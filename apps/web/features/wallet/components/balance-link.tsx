import { getWallet } from '../data';
import { Balance } from './balance';

/** The balance in the header, which opens the wallet. Nothing when nobody is signed in. */
export async function BalanceLink() {
  // The page itself reports a failure, so a missing balance must not take the header down.
  const wallet = await getWallet().catch(() => null);
  return wallet && <Balance wallet={wallet} />;
}
