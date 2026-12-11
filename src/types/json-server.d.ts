// json-server 0.17 n'a pas de types : le strict nécessaire aux tests du middleware de l'API.
declare module 'json-server' {
  interface LowdbChain {
    value(): unknown
    write(): unknown
  }

  interface Lowdb {
    getState(): Record<string, unknown>
    get(path: string): LowdbChain
  }

  const jsonServer: {
    router(source: object): { db: Lowdb }
  }

  export default jsonServer
}
