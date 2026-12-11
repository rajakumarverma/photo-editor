import './globals.css';

export const metadata = { title: 'Photo Editor', description: 'Studio-quality product photos, in seconds.' };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
