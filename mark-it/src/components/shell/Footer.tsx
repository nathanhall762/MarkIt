import { Icon } from '@iconify/react';
import facebookIcon from '@iconify/icons-mdi/facebook';
import twitterIcon from '@iconify/icons-mdi/twitter';
import instagramIcon from '@iconify/icons-mdi/instagram';

const iconMap = {
  facebook: facebookIcon,
  twitter: twitterIcon,
  instagram: instagramIcon,
};

export interface FooterProps {
  navs: { link: string; name: string }[];
  address?: string;
  email?: string;
  socials: { link: string; type: string }[];
  phone: string;
  copyright: string;
}

const Footer: React.FC<FooterProps> = ({
  address,
  email,
  copyright,
  navs,
  phone,
  socials,
}) => {
  const getIconFromSocialsType = (type: string) =>
    iconMap[type as 'facebook' | 'twitter' | 'instagram'];

  return (
    <footer className="bg-surface border-t border-border py-10 px-6 text-primary">
      <div className="max-w-6xl mx-auto flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
        <div className="space-y-1 text-xs text-secondary text-center lg:text-left">
          <div className="text-sm font-bold text-primary">MarkItStorage</div>
          {address && <p>{address}</p>}
          {email && <p>{email}</p>}
          <p>{phone}</p>
        </div>

        <div className="flex flex-col items-center lg:items-end gap-4">
          <nav className="flex flex-wrap items-center justify-center lg:justify-end gap-5 text-xs font-semibold">
            {navs.map((nav) => (
              <a
                className="text-secondary hover:text-brand-primary transition-colors"
                href={nav.link}
                key={nav.link}
              >
                {nav.name}
              </a>
            ))}
            <a
              href="mailto:support@markitstorage.com"
              className="px-4 py-2 rounded-xl bg-action-primary hover:bg-action-primary-hover text-on-action-primary text-xs font-bold transition shadow-sm"
            >
              Contact Support
            </a>
          </nav>

          <div className="flex items-center gap-4">
            {socials.map((social) => (
              <a
                href={social.link}
                key={social.type}
                aria-label={social.type}
                className="text-secondary hover:text-brand-primary transition-colors"
              >
                <Icon
                  icon={
                    getIconFromSocialsType(social.type) || 'mdi:alert-circle'
                  }
                  width="24"
                  height="24"
                />
              </a>
            ))}
          </div>
        </div>
      </div>

      <p className="max-w-6xl mx-auto mt-6 pt-4 border-t border-border text-center text-xs text-secondary">
        © {copyright} • Zero-Knowledge Vault &amp; Storage Network
      </p>
    </footer>
  );
};

export default Footer;
