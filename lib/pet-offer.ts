export const petOffers = {
  catalog: { title: "Diseño listo", price: 20000 },
  custom: { title: "Personalizada", price: 25000 },
} as const;

export type PetOffer = keyof typeof petOffers;
export const pesos = (value: number) => "$" + value.toLocaleString("es-AR");
export const petUpgrade = pesos(petOffers.custom.price - petOffers.catalog.price);
