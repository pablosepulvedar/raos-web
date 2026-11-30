import { useSyncExternalStore } from 'react'

// cuentas.<dominio> (finanzas personales) sirve /cuentas/* con la URL limpia, así que
// usePathname() no dice "/cuentas": hay que mirar el host. En el servidor no se sabe y
// responde false; React lo corrige al hidratar sin protestar.
const nada = () => () => {}
export const useEsCuentas = () =>
  useSyncExternalStore(nada, () => location.hostname.startsWith('cuentas.'), () => false)
