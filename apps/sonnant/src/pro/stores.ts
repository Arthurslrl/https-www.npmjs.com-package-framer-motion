import { Capacitor } from '@capacitor/core';
import { PURCHASES_ERROR_CODE, Purchases, type CustomerInfo, type PurchasesPackage } from '@revenuecat/purchases-capacitor';
import { CLES_REVENUECAT } from '../config';
import { definirPro } from '../etat/magasin';
import type { Boutique, Offre } from './boutique';
import type { OffreId } from './licence';

/** Nom du droit à créer dans RevenueCat. */
const DROIT = 'pro';

const estPro = (info: CustomerInfo): boolean => DROIT in info.entitlements.active;

const estAnnulation = (e: unknown): boolean => (e as { code?: string } | null)?.code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR;

export function boutiqueStores(): Boutique {
  const cle = CLES_REVENUECAT[Capacitor.getPlatform() as 'android' | 'ios'];
  const fermee: Boutique = {
    mode: 'fermee',
    demarrer: async () => null,
    offres: async () => [],
    acheter: async () => 'annule',
    restaurer: async () => false,
    gerer: async () => null,
  };
  if (!cle) return fermee;

  let paquets: Partial<Record<OffreId, PurchasesPackage>> = {};

  return {
    mode: 'store',
    async demarrer() {
      await Purchases.configure({ apiKey: cle });
      await Purchases.addCustomerInfoUpdateListener((info) => definirPro(estPro(info)));
      try {
        definirPro(estPro((await Purchases.getCustomerInfo()).customerInfo));
      } catch {
        // Premier lancement hors connexion : l'écouteur ci-dessus prendra le relais dès que le store répondra.
      }
      return null;
    },
    async offres() {
      const { current } = await Purchases.getOfferings();
      paquets = { annuel: current?.annual ?? undefined, mensuel: current?.monthly ?? undefined };
      const offres: Offre[] = [];
      for (const id of ['annuel', 'mensuel'] as const) {
        const produit = paquets[id]?.product;
        if (produit) offres.push({ id, prix: produit.priceString, parMois: id === 'annuel' ? produit.pricePerMonthString : null });
      }
      return offres;
    },
    async acheter(offre) {
      const aPackage = paquets[offre];
      if (!aPackage) throw new Error('Cette offre n’est pas disponible pour le moment.');
      try {
        const { customerInfo } = await Purchases.purchasePackage({ aPackage });
        definirPro(estPro(customerInfo));
        return estPro(customerInfo) ? 'actif' : 'annule';
      } catch (e) {
        if (estAnnulation(e)) return 'annule';
        throw new Error('L’achat n’a pas abouti. Réessayez dans un instant.');
      }
    },
    async restaurer() {
      const { customerInfo } = await Purchases.restorePurchases();
      definirPro(estPro(customerInfo));
      return estPro(customerInfo);
    },
    gerer: async () => (await Purchases.getCustomerInfo()).customerInfo.managementURL,
  };
}
