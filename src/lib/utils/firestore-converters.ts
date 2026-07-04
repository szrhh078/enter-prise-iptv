import type { QueryDocumentSnapshot, FirestoreDataConverter } from "firebase/firestore";

/** Generic typed-converter factory so every collection query returns typed docs, not raw `DocumentData`. */
export function converter<T extends { id: string }>(): FirestoreDataConverter<T> {
  return {
    toFirestore: (data: T) => data,
    fromFirestore: (snap: QueryDocumentSnapshot) => ({ ...(snap.data() as T), id: snap.id }),
  };
}
