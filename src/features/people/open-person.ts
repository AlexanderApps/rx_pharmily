import { create } from "zustand";

/** Whose profile is open over the page. */
export const usePerson = create<{ id: string | null }>(() => ({ id: null }));

export const openPerson = (id: string) => usePerson.setState({ id });
export const closePerson = () => usePerson.setState({ id: null });
