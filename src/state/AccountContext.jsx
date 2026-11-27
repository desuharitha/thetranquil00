import { createContext, useContext, useEffect, useState } from 'react';
import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { accountError, auth, firebaseConfigured } from '../services/firebase.js';

const AccountContext = createContext(null);

export function AccountProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(firebaseConfigured);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!auth) return;
    return onAuthStateChanged(auth, next => {
      setUser(next);
      setLoading(false);
    }, failure => {
      setError(accountError(failure));
      setLoading(false);
    });
  }, []);

  async function changeAccount() {
    setBusy(true);
    setError('');
    try {
      if (user) await signOut(auth);
      else await signInWithPopup(auth, new GoogleAuthProvider());
    } catch (failure) {
      if (!['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(failure.code)) {
        setError(accountError(failure));
      }
    } finally {
      setBusy(false);
    }
  }

  return <AccountContext.Provider value={{ user, loading, busy, error, changeAccount, configured: firebaseConfigured }}>
    {children}
  </AccountContext.Provider>;
}

export const useAccount = () => useContext(AccountContext);
