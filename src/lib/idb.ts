const open = () => new Promise<IDBDatabase>((res, rej) => {
  const r = indexedDB.open('locked', 1)
  r.onupgradeneeded = () => r.result.createObjectStore('media')
  r.onsuccess = () => res(r.result)
  r.onerror = () => rej(r.error)
})
const tx = async <T,>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>) => {
  const db = await open()
  return new Promise<T>((res, rej) => {
    const req = fn(db.transaction('media', mode).objectStore('media'))
    req.onsuccess = () => res(req.result)
    req.onerror = () => rej(req.error)
  })
}
export const putBlob = (id: string, b: Blob) => tx('readwrite', s => s.put(b, id))
export const getBlob = (id: string) => tx<Blob | undefined>('readonly', s => s.get(id))
export const delBlob = (id: string) => tx('readwrite', s => s.delete(id))
export const clearBlobs = () => tx('readwrite', s => s.clear())
