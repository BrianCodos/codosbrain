export const formatCurrency = (amount: number): string => {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP', // Using COP as per user example "800.000" which implies logic often seen in LATAM/Colombia
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount);
};
