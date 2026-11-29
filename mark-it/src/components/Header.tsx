import { useState, useEffect } from 'react';
import { Icon } from '@iconify/react';
import menuIcon from '@iconify/icons-mdi/menu';
import closeIcon from '@iconify/icons-mdi/close';
import { handleLogOut } from '../auth/logout';
import { getAuth, onAuthStateChanged } from 'firebase/auth';
import { firebaseApp } from '../firebase';
import { useAuthStore } from '../StateStore';

const logInButtonClasses =
  'rounded-xl bg-action-primary px-4 py-2 text-on-action-primary transition-colors hover:bg-action-primary-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action-primary';
const logOutButtonClasses =
  'rounded-xl border border-border bg-surface-subtle px-4 py-2 text-secondary transition-colors hover:bg-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action-primary';


interface HeaderProps {
  title: string;
  navs: { link: string; name: string }[];
  cta: string;
}

const Header: React.FC<HeaderProps> = ({ title, navs }) => {
  const [isNavOpen, setIsNavOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);

  useEffect(() => {
    return onAuthStateChanged(
      getAuth(firebaseApp),
      (firebaseUser) => {
        setUser(
          firebaseUser
            ? {
                uid: firebaseUser.uid,
                email: firebaseUser.email,
                username: firebaseUser.displayName,
              }
            : null
        );
      },
      (error) => {
        console.error('Error observing Firebase authentication state:', error);
        setUser(null);
      }
    );
  }, [setUser]);

  useEffect(() => {
    const headerHeight = 200; // Adjust as needed

    const handleScroll = () => {
      const offset = window.scrollY;
      setIsScrolled(offset > headerHeight);
    };

    window.addEventListener('scroll', handleScroll);

    return () => {
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  const toggleNav = () => {
    setIsNavOpen(!isNavOpen);
    setIsScrolled(isNavOpen ? false : true);
  };

  return (
    <header
      id='Header' className={`absolute top-0 z-[60] @container h-[7.5vh] flex w-full justify-between px-4 py-2 text-center align-middle transition-all duration-1000 ${isScrolled ? 'bg-opacity-100' : 'bg-opacity-100 dark:bg-opacity-100'} bg-brand-primary @3xl:hover:bg-opacity-100`}
    >
      <div className='items-center justify-center align-middle @3xl:col-span-1 flex'>
        <h2 className='text-center text-2xl text-black transition-all duration-300 hover:text-accent dark:text-white'>
          <a href='/' className='align-middle'>{title}</a>
        </h2>
      </div>
      <nav className='hidden items-center justify-center gap-16 align-middle @3xl:col-span-3 @3xl:flex'>
        {navs.map((nav) => (
          <a
            className='text-bold text-base text-black transition duration-300 ease-in-out hover:text-accent dark:text-white'
            href={`${nav.link}`}
            key={nav.name}
          >
            {nav.name}
          </a>
        ))}
      </nav>
      <div
        onClick={toggleNav}
        className={`z-50 flex w-10 cursor-pointer items-center justify-center text-2xl text-black transition-transform duration-300 @3xl:hidden dark:text-white ${isNavOpen ? 'rotate-180 opacity-100' : 'rotate-0 opacity-50'}`}
      >
        {isNavOpen ? <Icon icon={closeIcon} /> : <Icon icon={menuIcon} />}
      </div>

      <div
        className={`absolute left-0 top-full z-[70] w-full transform bg-surface-brand shadow-md @3xl:hidden ${isNavOpen ? 'scale-y-100' : 'scale-y-0'} origin-top transition-transform duration-300 ease-in-out`}
      >
        <nav className='flex flex-col dark:bg-dkbg1'>
          {navs.map((nav, index) => (
            <a
              key={index}
              href={`${nav.link}`}
              className='px-6 py-4 text-base text-black dark:bg-dkbg1 dark:text-white'
            >
              {nav.name}
            </a>
          ))}
          {user ? (
            <>
              <a
                href='/app'
                className='px-6 py-4 text-base text-primary dark:text-white'
              >
                App
              </a>
              <button
                type='button'
                onClick={handleLogOut}
                className={`my-2 mb-4 self-center ${logOutButtonClasses}`}
              >
                Log Out
              </button>
            </>
          ) : (
            <a
              href='/app'
              className={`my-2 mb-4 self-center ${logInButtonClasses}`}
            >
              Log In
            </a>
          )}
        </nav>
      </div>
      <div className='hidden @3xl:col-span-1 @3xl:flex justify-center items-center align-middle gap-3'>
        <a
          href='/app'
          className='transform rounded-xl bg-tertiary px-4 py-2 text-lg transition duration-300 ease-in-out hover:scale-110 hover:bg-accent'
        >
          App
        </a>
        {user && (
          <button
            type='button'
            onClick={handleLogOut}
            className={logOutButtonClasses}
          >
            Log Out
          </button>
        )}
      </div>
    </header>
  );
};

export default Header;