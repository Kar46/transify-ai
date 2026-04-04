export const metadata = {
  title: 'Transify API',
  description: 'Translation API backend for the Transify Chrome extension',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
