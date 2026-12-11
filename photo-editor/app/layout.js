import './globals.css';

export const metadata = { title: 'AI Product Photo Editor', description: 'Marketplace-ready product photos, paid per image.' };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
