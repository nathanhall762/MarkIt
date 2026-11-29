import { firebaseApp } from '../firebase';
import { useAuthStore } from '../StateStore';

export const handleLogOut = async () => {
  const { getAuth } = await import('firebase/auth');
  const auth = getAuth(firebaseApp);

  try {
    await auth.signOut();
    useAuthStore.getState().setUser(null);
  } catch (error) {
    console.error('Error signing out:', error);
    alert('Could not sign out. Please try again.');
  }
};
