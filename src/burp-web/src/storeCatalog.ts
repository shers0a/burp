import type { DrinkCategory } from './types'

/**
 * Băuturi din gama uzuală a lanțurilor mari din România, ca să nu tastați voi 40 de
 * procentaje de pe sticle la ora 9 seara.
 *
 * ATENȚIE, ca să nu vă bazați pe ce nu e:
 *  - **nu e stoc live.** Nu există un API public de stocuri la lanțurile astea, deci lista
 *    e făcută din sortimentul obișnuit, nu din ce e pe raft diseară. Ce nu găsiți, ștergeți.
 *  - **procentajele sunt cele uzuale ale produsului** și se mai schimbă între loturi, țări
 *    și variante (ex. „fără alcool”, „radler”). Dacă rezultatul contează, luați cifra de pe
 *    sticlă — se corectează dintr-un tap în tab-ul Băuturi și clasamentul se recalculează.
 *  - mărcile naționale se găsesc în toate lanțurile; la `store` sunt trecute doar acolo unde
 *    e vorba de **marca proprie a lanțului**, care chiar e exclusivă.
 */

export type Store = 'Toate' | 'Lidl' | 'Kaufland' | 'Carrefour' | 'Metro' | 'Mega Image'

export interface StoreProduct {
  name: string
  category: DrinkCategory
  abv: number
  ml: number
  /** 'Toate' = marcă națională, se găsește peste tot. Altfel e marca proprie a lanțului. */
  store: Store
}

export const STORES: Store[] = ['Toate', 'Lidl', 'Kaufland', 'Carrefour', 'Metro', 'Mega Image']

export const STORE_PRODUCTS: StoreProduct[] = [
  // ---- bere, mărci proprii (astea chiar sunt exclusive pe lanț) ----
  { name: 'Perlenbacher Premium', category: 'Beer', abv: 4.9, ml: 500, store: 'Lidl' },
  { name: 'Argus', category: 'Beer', abv: 4.5, ml: 500, store: 'Lidl' },
  { name: 'Perlenbacher Radler', category: 'Beer', abv: 2.0, ml: 500, store: 'Lidl' },
  { name: 'K-Classic Bere', category: 'Beer', abv: 4.7, ml: 500, store: 'Kaufland' },
  { name: 'Wernesgrüner', category: 'Beer', abv: 4.9, ml: 500, store: 'Kaufland' },
  { name: 'Carrefour Classic Bere', category: 'Beer', abv: 4.5, ml: 500, store: 'Carrefour' },
  { name: 'ARO Bere', category: 'Beer', abv: 4.3, ml: 500, store: 'Metro' },
  { name: 'Fine Life Bere', category: 'Beer', abv: 4.7, ml: 500, store: 'Metro' },
  { name: '365 Bere', category: 'Beer', abv: 4.5, ml: 500, store: 'Mega Image' },

  // ---- bere românească ----
  { name: 'Ciuc Premium', category: 'Beer', abv: 4.6, ml: 500, store: 'Toate' },
  { name: 'Timișoreana', category: 'Beer', abv: 5.0, ml: 500, store: 'Toate' },
  { name: 'Ursus Premium', category: 'Beer', abv: 5.0, ml: 500, store: 'Toate' },
  { name: 'Ursus Black', category: 'Beer', abv: 6.0, ml: 500, store: 'Toate' },
  { name: 'Bergenbier', category: 'Beer', abv: 5.0, ml: 500, store: 'Toate' },
  { name: 'Silva Original', category: 'Beer', abv: 5.0, ml: 500, store: 'Toate' },
  { name: 'Silva Dark', category: 'Beer', abv: 7.0, ml: 500, store: 'Toate' },
  { name: 'Stejar Tare', category: 'Beer', abv: 7.2, ml: 500, store: 'Toate' },
  { name: 'Neumarkt', category: 'Beer', abv: 4.7, ml: 500, store: 'Toate' },
  { name: 'Golden Brau', category: 'Beer', abv: 4.5, ml: 500, store: 'Toate' },
  { name: 'Ciucaș', category: 'Beer', abv: 4.6, ml: 500, store: 'Toate' },
  { name: 'Ciuc Radler Lămâie', category: 'Beer', abv: 2.0, ml: 500, store: 'Toate' },

  // ---- bere de import ----
  { name: 'Heineken', category: 'Beer', abv: 5.0, ml: 500, store: 'Toate' },
  { name: 'Tuborg', category: 'Beer', abv: 4.6, ml: 500, store: 'Toate' },
  { name: 'Carlsberg', category: 'Beer', abv: 5.0, ml: 500, store: 'Toate' },
  { name: 'Staropramen', category: 'Beer', abv: 5.0, ml: 500, store: 'Toate' },
  { name: "Beck's", category: 'Beer', abv: 5.0, ml: 500, store: 'Toate' },
  { name: 'Corona Extra', category: 'Beer', abv: 4.5, ml: 330, store: 'Toate' },
  { name: 'Peroni Nastro Azzurro', category: 'Beer', abv: 5.1, ml: 330, store: 'Toate' },
  { name: 'Paulaner Weissbier', category: 'Beer', abv: 5.5, ml: 500, store: 'Toate' },
  { name: 'Erdinger Weissbier', category: 'Beer', abv: 5.3, ml: 500, store: 'Toate' },
  { name: 'Leffe Blonde', category: 'Beer', abv: 6.6, ml: 330, store: 'Toate' },
  { name: 'Hoegaarden', category: 'Beer', abv: 4.9, ml: 330, store: 'Toate' },
  { name: 'Guinness Draught', category: 'Beer', abv: 4.2, ml: 440, store: 'Toate' },
  { name: 'Bitburger', category: 'Beer', abv: 4.8, ml: 500, store: 'Toate' },

  // ---- cidru ----
  { name: 'Strongbow Gold Apple', category: 'Cider', abv: 4.5, ml: 330, store: 'Toate' },
  { name: 'Somersby Apple', category: 'Cider', abv: 4.5, ml: 330, store: 'Toate' },
  { name: 'Kingswood', category: 'Cider', abv: 4.5, ml: 330, store: 'Toate' },

  // ---- tării românești ----
  { name: 'Alexandrion 7 Stele', category: 'Spirit', abv: 37.5, ml: 50, store: 'Toate' },
  { name: 'Alexandrion 5 Stele', category: 'Spirit', abv: 37.5, ml: 50, store: 'Toate' },
  { name: 'Unirea Vodcă', category: 'Spirit', abv: 40, ml: 50, store: 'Toate' },
  { name: 'Stalinskaya', category: 'Spirit', abv: 40, ml: 50, store: 'Toate' },
  { name: 'Bucium Vodcă', category: 'Spirit', abv: 40, ml: 50, store: 'Toate' },
  { name: 'Țuică de prune', category: 'Shot', abv: 40, ml: 50, store: 'Toate' },
  { name: 'Pălincă de Turț', category: 'Shot', abv: 50, ml: 50, store: 'Toate' },
  { name: 'Vinars Murfatlar', category: 'Spirit', abv: 37.5, ml: 50, store: 'Toate' },

  // ---- tării de import ----
  { name: 'Absolut Vodka', category: 'Spirit', abv: 40, ml: 50, store: 'Toate' },
  { name: 'Finlandia', category: 'Spirit', abv: 40, ml: 50, store: 'Toate' },
  { name: 'Smirnoff Red', category: 'Spirit', abv: 37.5, ml: 50, store: 'Toate' },
  { name: "Jack Daniel's", category: 'Spirit', abv: 40, ml: 50, store: 'Toate' },
  { name: 'Jameson', category: 'Spirit', abv: 40, ml: 50, store: 'Toate' },
  { name: 'Johnnie Walker Red', category: 'Spirit', abv: 40, ml: 50, store: 'Toate' },
  { name: "Ballantine's", category: 'Spirit', abv: 40, ml: 50, store: 'Toate' },
  { name: 'Chivas Regal 12', category: 'Spirit', abv: 40, ml: 50, store: 'Toate' },
  { name: 'Bacardi Carta Blanca', category: 'Spirit', abv: 37.5, ml: 50, store: 'Toate' },
  { name: 'Havana Club 3 Años', category: 'Spirit', abv: 40, ml: 50, store: 'Toate' },
  { name: 'Captain Morgan Spiced', category: 'Spirit', abv: 35, ml: 50, store: 'Toate' },
  { name: 'Beefeater Gin', category: 'Spirit', abv: 40, ml: 50, store: 'Toate' },
  { name: 'Bombay Sapphire', category: 'Spirit', abv: 40, ml: 50, store: 'Toate' },
  { name: "Gordon's Gin", category: 'Spirit', abv: 37.5, ml: 50, store: 'Toate' },
  { name: 'Tanqueray', category: 'Spirit', abv: 43.1, ml: 50, store: 'Toate' },
  { name: 'Jose Cuervo Especial', category: 'Shot', abv: 38, ml: 50, store: 'Toate' },
  { name: 'Olmeca Tequila', category: 'Shot', abv: 38, ml: 50, store: 'Toate' },
  { name: 'Jägermeister', category: 'Shot', abv: 35, ml: 40, store: 'Toate' },
  { name: 'Becherovka', category: 'Shot', abv: 38, ml: 40, store: 'Toate' },
  { name: 'Metaxa 5*', category: 'Spirit', abv: 38, ml: 50, store: 'Toate' },
  { name: 'Ouzo 12', category: 'Shot', abv: 38, ml: 50, store: 'Toate' },

  // ---- lichioruri & aperitive ----
  { name: 'Aperol', category: 'Cocktail', abv: 11, ml: 100, store: 'Toate' },
  { name: 'Campari', category: 'Cocktail', abv: 25, ml: 50, store: 'Toate' },
  { name: 'Martini Bianco', category: 'Cocktail', abv: 15, ml: 100, store: 'Toate' },
  { name: 'Baileys', category: 'Cocktail', abv: 17, ml: 50, store: 'Toate' },
  { name: 'Disaronno Amaretto', category: 'Shot', abv: 28, ml: 40, store: 'Toate' },
  { name: 'Kahlúa', category: 'Cocktail', abv: 16, ml: 50, store: 'Toate' },
  { name: 'Limoncello', category: 'Shot', abv: 25, ml: 40, store: 'Toate' },

  // ---- vin ----
  { name: 'Cotnari Grasă', category: 'Wine', abv: 12, ml: 150, store: 'Toate' },
  { name: 'Murfatlar Sec', category: 'Wine', abv: 12.5, ml: 150, store: 'Toate' },
  { name: 'Jidvei Fetească Regală', category: 'Wine', abv: 12, ml: 150, store: 'Toate' },
  { name: 'Cramele Recaș Sole', category: 'Wine', abv: 13.5, ml: 150, store: 'Toate' },
  { name: 'Purcari Negru de Purcari', category: 'Wine', abv: 14, ml: 150, store: 'Toate' },
  { name: 'Budureasca Merlot', category: 'Wine', abv: 13.5, ml: 150, store: 'Toate' },
  { name: 'Domeniile Sâmburești Cabernet', category: 'Wine', abv: 14, ml: 150, store: 'Toate' },
  { name: 'Zarea Spumant Extra Sec', category: 'Wine', abv: 11.5, ml: 150, store: 'Toate' },
  { name: 'Prosecco DOC', category: 'Wine', abv: 11, ml: 150, store: 'Toate' },
]

/** Grupate pe magazin, pentru selectorul din tab-ul Băuturi. */
export function productsByStore(store: Store): StoreProduct[] {
  return store === 'Toate'
    ? STORE_PRODUCTS.filter(p => p.store === 'Toate')
    : STORE_PRODUCTS.filter(p => p.store === store)
}
