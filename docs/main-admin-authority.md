# Main Instructor / Super Admin authority

Main Admin authority is bound server-side to the immutable `users.id` UUID for the owner account. It is not derived from an email address, request input, role alone, or a public environment variable. Changing the designated account requires a reviewed code release and is not editable from the Admin Panel.

Only this account can create, approve, deactivate, or remove administrator accounts and edit public instructor profiles. Removing another admin is a safe deactivation: the user row and historical attribution remain, their course ownership transfers to the Main Admin, and their sessions and password-reset tokens are revoked. The Main Admin cannot remove or modify their own authority.
