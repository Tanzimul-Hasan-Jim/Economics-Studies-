/** Create a client proxy without initializing its backing service on import. */
export function createLazyClient<T extends object>(getClient: () => T): T {
  let client: T | undefined
  const resolveClient = () => (client ??= getClient())

  return new Proxy(Object.create(null) as T, {
    get(_target, property) {
      const resolved = resolveClient()
      const value = Reflect.get(resolved, property, resolved)
      return typeof value === "function" ? value.bind(resolved) : value
    },
    set(_target, property, value) {
      return Reflect.set(resolveClient(), property, value)
    },
    has(_target, property) {
      return Reflect.has(resolveClient(), property)
    },
  })
}
