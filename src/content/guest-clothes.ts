// The garment colours of every guest, townsperson and shopkeeper (looks 0 to 8). The staff uniform palette keeps clear of
// these (src/content/uniform.ts); the models in src/world/people.ts draw them.
export const clothes = [0xb5787d, 0xba944f, 0x829779, 0x927890, 0x69869c, 0xc78b85, 0x759d95, 0xb46941, 0x984454]
export const trousers = [0x687988, 0x72615f, 0x595e5f, 0x504963, 0x535e6a, 0x524e47, 0x705744, 0x535846, 0x473644]
/** Every garment colour a guest, townsperson or shopkeeper can wear (tops, trousers, jacket, skirt legs, owner shirt). */
export const guestClothes: readonly number[] = [...clothes, ...trousers, 0x645255, 0x514a46]
