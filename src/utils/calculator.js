import { generateId } from './helpers';

// Landed cost for one carton: goods + share of freight + share of clearing,
// with freight/clearing split by the carton's share of container CBM.
export function calculateItem(constants, product) {
  const { dollarRate, freightUSD, clearingNGN, containerCBM } = constants;
  const { cartonPriceUSD, quantityPerCarton, cartonCBM } = product;

  const goodsValueNGN = cartonPriceUSD * dollarRate;
  const freightNGN = (cartonCBM / containerCBM) * freightUSD * dollarRate;
  const clearingPerCarton = (cartonCBM / containerCBM) * clearingNGN;
  const totalCartonCost = goodsValueNGN + freightNGN + clearingPerCarton;
  const costPerPiece = totalCartonCost / quantityPerCarton;

  return {
    goodsValueNGN,
    freightNGN,
    clearingPerCarton,
    totalCartonCost,
    costPerPiece,
  };
}

export function recalculateSessionItems(constants, items) {
  return items.map((item) => {
    const result = calculateItem(
      {
        dollarRate: Number(constants.dollarRate),
        freightUSD: Number(constants.freightUSD),
        clearingNGN: Number(constants.clearingNGN),
        containerCBM: Number(constants.containerCBM),
      },
      item,
    );

    const sellingPricePerPiece = item.pricing?.sellingPricePerPiece || 0;
    const quantityPerCarton = item.quantityPerCarton || 0;
    const sellingPricePerCarton = sellingPricePerPiece * quantityPerCarton;
    const profitPerPiece = sellingPricePerPiece - result.costPerPiece;
    const profitPerCarton = sellingPricePerCarton - result.totalCartonCost;

    return {
      ...item,
      result,
      pricing: {
        ...item.pricing,
        sellingPricePerPiece,
        sellingPricePerCarton,
        profitPerPiece,
        profitPerCarton,
      },
    };
  });
}

// Sample container shown on the welcome screen and saved as an editable,
// removable session on first sign-up. Figures are illustrative.
const DEMO_CONSTANTS = { dollarRate: 1410, freightUSD: 6500, clearingNGN: 17850000, containerCBM: 66.3 };
const DEMO_PRODUCTS = [
  { itemName: 'Rubik cube', cartonPriceUSD: 22, quantityPerCarton: 360, cartonCBM: 0.12, sellingPricePerPiece: 333 },
  { itemName: 'Baby doll', cartonPriceUSD: 80, quantityPerCarton: 480, cartonCBM: 0.35, sellingPricePerPiece: 920 },
  { itemName: 'Talking torchlight', cartonPriceUSD: 30, quantityPerCarton: 60, cartonCBM: 0.2, sellingPricePerPiece: 3500 },
];

export function buildDemoSession() {
  const items = recalculateSessionItems(
    DEMO_CONSTANTS,
    DEMO_PRODUCTS.map(({ sellingPricePerPiece, ...product }) => ({
      id: generateId('item'),
      ...product,
      pricing: { sellingPricePerPiece },
    })),
  );
  return {
    id: generateId('sess'),
    name: 'Sample shipment',
    isDemo: true,
    createdAt: new Date().toISOString(),
    constants: { ...DEMO_CONSTANTS },
    items,
  };
}
