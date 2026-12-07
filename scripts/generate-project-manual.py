from __future__ import annotations

from pathlib import Path
from html import escape
import re

import markdown
from bs4 import BeautifulSoup, NavigableString, Tag
from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.shared import Inches, Pt, RGBColor
from docx.oxml import OxmlElement
from docx.oxml.ns import qn


ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs"
SOURCE = DOCS / "PROJECT_MANUAL_BN.md"
DOCX_OUT = DOCS / "Economics_Studies_Project_Manual_BN.docx"
HTML_OUT = DOCS / "Economics_Studies_Project_Manual_BN.html"

BLUE = "12365B"
CYAN = "087E8B"
INK = "1F2937"
MUTED = "526174"
PALE = "EAF3F8"
FONT = "Nirmala UI"


def set_run_font(run, name: str = FONT, size: float | None = None, color: str | None = None):
    run.font.name = name
    run._element.get_or_add_rPr().rFonts.set(qn("w:eastAsia"), name)
    if size:
        run.font.size = Pt(size)
    if color:
        run.font.color.rgb = RGBColor.from_string(color)


def shade(cell, fill: str):
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:fill"), fill)
    tc_pr.append(shd)


def set_cell_margins(cell, top=80, start=90, bottom=80, end=90):
    tc = cell._tc
    tc_pr = tc.get_or_add_tcPr()
    margins = tc_pr.first_child_found_in("w:tcMar")
    if margins is None:
        margins = OxmlElement("w:tcMar")
        tc_pr.append(margins)
    for edge, value in (("top", top), ("start", start), ("bottom", bottom), ("end", end)):
        node = margins.find(qn(f"w:{edge}"))
        if node is None:
            node = OxmlElement(f"w:{edge}")
            margins.append(node)
        node.set(qn("w:w"), str(value))
        node.set(qn("w:type"), "dxa")


def set_repeat_table_header(row):
    tr_pr = row._tr.get_or_add_trPr()
    tbl_header = OxmlElement("w:tblHeader")
    tbl_header.set(qn("w:val"), "true")
    tr_pr.append(tbl_header)


def add_field(paragraph, field: str):
    run = paragraph.add_run()
    begin = OxmlElement("w:fldChar")
    begin.set(qn("w:fldCharType"), "begin")
    instr = OxmlElement("w:instrText")
    instr.set(qn("xml:space"), "preserve")
    instr.text = field
    separate = OxmlElement("w:fldChar")
    separate.set(qn("w:fldCharType"), "separate")
    placeholder = OxmlElement("w:t")
    placeholder.text = "1"
    end = OxmlElement("w:fldChar")
    end.set(qn("w:fldCharType"), "end")
    for element in (begin, instr, separate, placeholder, end):
        run._r.append(element)
    set_run_font(run, size=8, color=MUTED)


def add_inline(paragraph, node, *, bold=False, italic=False, code=False):
    if isinstance(node, NavigableString):
        text = str(node)
        if not text:
            return
        run = paragraph.add_run(text)
        set_run_font(run, "Consolas" if code else FONT, 8.2 if code else None, CYAN if code else None)
        run.bold = bold
        run.italic = italic
        return
    if not isinstance(node, Tag):
        return
    name = node.name.lower()
    new_bold = bold or name in {"strong", "b"}
    new_italic = italic or name in {"em", "i"}
    new_code = code or name == "code"
    if name == "br":
        paragraph.add_run().add_break()
        return
    for child in node.children:
        add_inline(paragraph, child, bold=new_bold, italic=new_italic, code=new_code)
    if name == "a" and node.get("href", "").startswith("http"):
        run = paragraph.add_run(f" ({node['href']})")
        set_run_font(run, size=8.5, color=CYAN)


def add_html_paragraph(doc, tag: Tag, style=None):
    para = doc.add_paragraph(style=style)
    for child in tag.children:
        add_inline(para, child)
    return para


def add_table(doc, table_tag: Tag):
    rows = table_tag.find_all("tr")
    if not rows:
        return
    col_count = max(len(row.find_all(["th", "td"], recursive=False)) for row in rows)
    table = doc.add_table(rows=0, cols=col_count)
    table.style = "Table Grid"
    table.autofit = True
    for row_index, html_row in enumerate(rows):
        cells = html_row.find_all(["th", "td"], recursive=False)
        doc_row = table.add_row()
        if row_index == 0:
            set_repeat_table_header(doc_row)
        for index, html_cell in enumerate(cells):
            cell = doc_row.cells[index]
            cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
            set_cell_margins(cell)
            if row_index == 0 or html_cell.name == "th":
                shade(cell, BLUE)
            elif row_index % 2 == 0:
                shade(cell, "F4F8FA")
            paragraph = cell.paragraphs[0]
            paragraph.paragraph_format.space_after = Pt(1)
            for child in html_cell.children:
                add_inline(paragraph, child)
            for run in paragraph.runs:
                set_run_font(run, "Consolas" if run.font.name == "Consolas" else FONT, 7.3, "FFFFFF" if row_index == 0 or html_cell.name == "th" else INK)
                if row_index == 0 or html_cell.name == "th":
                    run.bold = True
    doc.add_paragraph().paragraph_format.space_after = Pt(0)


def add_image(doc, tag: Tag):
    source = tag.get("src", "")
    image_path = (DOCS / source).resolve()
    if not image_path.is_file():
        p = doc.add_paragraph(f"[Screenshot missing: {source}]")
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        return
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.add_run().add_picture(str(image_path), width=Inches(6.3))
    if tag.get("alt"):
        caption = doc.add_paragraph(tag["alt"], style="Caption")
        caption.alignment = WD_ALIGN_PARAGRAPH.CENTER


def build_docx(soup: BeautifulSoup):
    doc = Document()
    section = doc.sections[0]
    section.top_margin = Inches(0.62)
    section.bottom_margin = Inches(0.62)
    section.left_margin = Inches(0.66)
    section.right_margin = Inches(0.66)

    normal = doc.styles["Normal"]
    normal.font.name = FONT
    normal._element.rPr.rFonts.set(qn("w:eastAsia"), FONT)
    normal.font.size = Pt(9.3)
    normal.font.color.rgb = RGBColor.from_string(INK)
    normal.paragraph_format.space_after = Pt(5)
    normal.paragraph_format.line_spacing = 1.1
    for style_name, size, color in (("Title", 31, BLUE), ("Subtitle", 16, CYAN), ("Heading 1", 20, BLUE), ("Heading 2", 14, CYAN), ("Heading 3", 11, BLUE)):
        style = doc.styles[style_name]
        style.font.name = FONT
        style._element.rPr.rFonts.set(qn("w:eastAsia"), FONT)
        style.font.size = Pt(size)
        style.font.bold = style_name != "Subtitle"
        style.font.color.rgb = RGBColor.from_string(color)
        style.paragraph_format.keep_with_next = True
    doc.styles["Caption"].font.name = FONT
    doc.styles["Caption"]._element.rPr.rFonts.set(qn("w:eastAsia"), FONT)
    doc.styles["Caption"].font.size = Pt(8)
    doc.styles["Caption"].font.italic = True
    doc.styles["Caption"].font.color.rgb = RGBColor.from_string(MUTED)

    header = section.header.paragraphs[0]
    header.text = "ECONOMICS STUDIES  |  PROJECT DOCUMENTATION & USER MANUAL"
    header.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    for run in header.runs:
        set_run_font(run, size=7.5, color=MUTED)
    footer = section.footer.paragraphs[0]
    footer.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = footer.add_run("Economics Studies  •  Internal project handover  •  Page ")
    set_run_font(run, size=8, color=MUTED)
    add_field(footer, "PAGE")

    body = soup.body or soup
    first_h1_seen = False
    started_content = False
    for element in list(body.children):
        if isinstance(element, NavigableString) or not isinstance(element, Tag):
            continue
        tag = element.name.lower()
        if tag == "h1":
            text = element.get_text(" ", strip=True)
            if not first_h1_seen:
                p = doc.add_paragraph(style="Title")
                p.paragraph_format.space_before = Pt(100)
                p.alignment = WD_ALIGN_PARAGRAPH.CENTER
                p.add_run(text)
                first_h1_seen = True
                started_content = True
                continue
            if text not in {"Economics Studies"}:
                doc.add_page_break()
            p = doc.add_paragraph(style="Heading 1")
            for child in element.children:
                add_inline(p, child)
            started_content = True
        elif tag == "h2" and first_h1_seen and not started_content:
            p = doc.add_paragraph(style="Subtitle")
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            for child in element.children:
                add_inline(p, child)
        elif tag == "h2":
            p = doc.add_paragraph(style="Heading 2")
            for child in element.children:
                add_inline(p, child)
        elif tag == "h3":
            p = doc.add_paragraph(style="Heading 3")
            for child in element.children:
                add_inline(p, child)
        elif tag == "p":
            if element.find("img"):
                for img in element.find_all("img"):
                    add_image(doc, img)
                continue
            p = add_html_paragraph(doc, element)
            if not started_content:
                p.alignment = WD_ALIGN_PARAGRAPH.CENTER
                for run in p.runs:
                    set_run_font(run, size=9, color=MUTED)
        elif tag == "blockquote":
            p = doc.add_paragraph()
            p.paragraph_format.left_indent = Inches(0.22)
            p.paragraph_format.right_indent = Inches(0.22)
            p.paragraph_format.space_before = Pt(5)
            p.paragraph_format.space_after = Pt(8)
            pPr = p._p.get_or_add_pPr()
            shd = OxmlElement("w:shd")
            shd.set(qn("w:fill"), PALE)
            pPr.append(shd)
            for child in element.descendants:
                if isinstance(child, NavigableString) and child.strip():
                    run = p.add_run(str(child))
                    set_run_font(run, size=8.7, color=BLUE)
        elif tag in {"ul", "ol"}:
            style = "List Bullet" if tag == "ul" else "List Number"
            for li in element.find_all("li", recursive=False):
                p = doc.add_paragraph(style=style)
                for child in li.children:
                    if isinstance(child, Tag) and child.name in {"ul", "ol"}:
                        continue
                    add_inline(p, child)
        elif tag == "table":
            add_table(doc, element)
        elif tag == "hr":
            p = doc.add_paragraph()
            p.paragraph_format.space_after = Pt(4)
            pPr = p._p.get_or_add_pPr()
            borders = OxmlElement("w:pBdr")
            bottom = OxmlElement("w:bottom")
            bottom.set(qn("w:val"), "single")
            bottom.set(qn("w:sz"), "8")
            bottom.set(qn("w:color"), CYAN)
            borders.append(bottom)
            pPr.append(borders)

    doc.core_properties.title = "Economics Studies — Project Documentation & User Manual"
    doc.core_properties.subject = "বাংলা developer, administrator ও learner handover manual"
    doc.core_properties.author = "Economics Studies Project Documentation"
    doc.save(DOCX_OUT)


def build_html(source: str):
    html_body = markdown.markdown(source, extensions=["tables", "fenced_code", "toc", "sane_lists"])
    style = """
@page { size: A4; margin: 16mm 15mm 17mm; }
* { box-sizing: border-box; }
body { font-family: 'Nirmala UI','Noto Sans Bengali','Segoe UI',sans-serif; color:#1f2937; font-size:10pt; line-height:1.55; }
h1,h2,h3 { break-after: avoid; color:#12365b; line-height:1.25; }
h1 { font-size:21pt; margin:26pt 0 9pt; border-bottom:2px solid #087e8b; padding-bottom:5pt; }
h1:first-of-type { font-size:30pt; text-align:center; border:0; margin-top:40mm; }
h2 { color:#087e8b; font-size:15pt; margin:19pt 0 6pt; }
h3 { font-size:11.5pt; margin:14pt 0 5pt; }
p,li { orphans:3; widows:3; }
table { border-collapse:collapse; width:100%; font-size:8pt; margin:7pt 0 12pt; break-inside:auto; }
tr { break-inside:avoid; }
th { background:#12365b; color:#fff; text-align:left; }
th,td { border:1px solid #bdcbd6; padding:4pt 5pt; vertical-align:top; }
tr:nth-child(even) td { background:#f4f8fa; }
blockquote { border-left:4px solid #087e8b; background:#eaf3f8; padding:8pt 12pt; margin:10pt 0; }
img { display:block; max-width:100%; max-height:235mm; height:auto; margin:6pt auto; object-fit:contain; break-inside:avoid; }
hr { border:0; border-top:1px solid #087e8b; margin:16pt 0; }
code { font-family:Consolas,monospace; font-size:8.5pt; color:#087e8b; }
pre { white-space:pre-wrap; background:#f1f5f9; padding:8pt; }
@media print { a { color:inherit; text-decoration:none; } }
"""
    HTML_OUT.write_text(
        "<!doctype html><html lang='bn'><head><meta charset='utf-8'>"
        "<meta name='viewport' content='width=device-width,initial-scale=1'>"
        "<title>Economics Studies — Project Manual</title><style>" + style + "</style></head>"
        "<body>" + html_body + "</body></html>",
        encoding="utf-8",
    )


def build_schema_catalog(source: str):
    schema = (ROOT / "prisma/schema.prisma").read_text(encoding="utf-8")
    sections = ["### 8.1.1 পূর্ণ Prisma field reference\n", "নিচের declaration সরাসরি `prisma/schema.prisma` থেকে নেওয়া। `?` nullable, `[]` array; `@map`, `@db`, `@default`, `@unique`, `@id` ও `@@index/@@unique` schema attribute-এর প্রকৃত অর্থ। Relation fields-ও তালিকায় আছে; এগুলো foreign-key column-এর সমার্থক নয়।\n"]
    for match in re.finditer(r"(?ms)^model\s+(\w+)\s*\{(.*?)^\}", schema):
        model, body = match.group(1), match.group(2)
        table_map = re.search(r"@@map\(\"([^\"]+)\"\)", body)
        table_name = table_map.group(1) if table_map else model
        sections.extend([f"#### `{model}` → `{table_name}`\n", "| Field | Prisma type and declaration |\n|---|---|\n"])
        constraints = []
        for line in body.splitlines():
            line = line.strip()
            if not line or line.startswith("//"):
                continue
            if line.startswith("@@"):
                constraints.append(line)
                continue
            pieces = line.split(None, 2)
            if len(pieces) >= 2:
                field = pieces[0]
                declaration = " ".join(pieces[1:])
                sections.append(f"| `{field}` | `{declaration.replace('|', '\\|')}` |\n")
        if constraints:
            sections.append("\n**Model constraints:** " + "; ".join(f"`{item}`" for item in constraints) + "\n")
    for match in re.finditer(r"(?ms)^enum\s+(\w+)\s*\{(.*?)^\}", schema):
        enum_name, body = match.group(1), match.group(2)
        values = [line.strip() for line in body.splitlines() if line.strip() and not line.strip().startswith("//")]
        sections.append(f"#### Enum `{enum_name}`\n\n`" + "`, `".join(values) + "`\n")

    start_marker = "<!-- DB_FIELD_CATALOG_START -->"
    end_marker = "<!-- DB_FIELD_CATALOG_END -->"
    if start_marker not in source or end_marker not in source:
        raise ValueError("The database field catalogue markers are missing from PROJECT_MANUAL_BN.md")
    start = source.index(start_marker) + len(start_marker)
    end = source.index(end_marker)
    generated = "\n" + "\n".join(sections) + "\n"
    updated = source[:start] + generated + source[end:]
    SOURCE.write_text(updated, encoding="utf-8")
    return updated


def build_source_file_index(source: str):
    included = ("app", "components", "lib", "prisma", "scripts", "hooks", "styles", "public")
    files = []
    for directory in included:
        base = ROOT / directory
        if not base.exists():
            continue
        files.extend(path.relative_to(ROOT).as_posix() for path in base.rglob("*") if path.is_file())
    files.sort()
    sections = ["### 3.1 Complete source file index\n", "এই index repository-র বর্তমান source/runtime tree থেকে তৈরি; `node_modules`, `.next`, environment/secrets এবং `data/`-এর ব্যক্তিগত runtime JSON/upload ইচ্ছাকৃতভাবে বাদ। Folder-wise responsibility উপরের table-এ; domain logic-এর বিস্তারিত map পরের subsection-এ।\n"]
    last_group = None
    for file_path in files:
        group = file_path.split("/", 1)[0]
        if group != last_group:
            sections.append(f"\n**`{group}/`**\n")
            last_group = group
        sections.append(f"- `{file_path}`\n")
    start_marker = "<!-- SOURCE_FILE_INDEX_START -->"
    end_marker = "<!-- SOURCE_FILE_INDEX_END -->"
    if start_marker not in source or end_marker not in source:
        raise ValueError("The source file index markers are missing from PROJECT_MANUAL_BN.md")
    start = source.index(start_marker) + len(start_marker)
    end = source.index(end_marker)
    updated = source[:start] + "\n" + "".join(sections) + source[end:]
    SOURCE.write_text(updated, encoding="utf-8")
    return updated


def main():
    source = build_source_file_index(SOURCE.read_text(encoding="utf-8"))
    source = build_schema_catalog(source)
    build_html(source)
    soup = BeautifulSoup(HTML_OUT.read_text(encoding="utf-8"), "html.parser")
    build_docx(soup)
    print(f"Created {DOCX_OUT.relative_to(ROOT)}")
    print(f"Created {HTML_OUT.relative_to(ROOT)} (PDF print source)")


if __name__ == "__main__":
    main()
