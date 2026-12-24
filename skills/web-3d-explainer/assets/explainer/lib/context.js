import { createContext, useContext } from '../vendor/react.js'

export const RootContext = createContext(null)
export const ParentContext = createContext(null)

export function useRoot() {
  const root = useContext(RootContext)
  if (!root) throw new Error('react-three-lite: 3D elements and hooks only work inside <Canvas>.')
  return root
}
