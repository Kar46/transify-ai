export default function Home() {
  return (
    <main style={{ fontFamily: 'system-ui, sans-serif', padding: '2rem', maxWidth: '600px', margin: '0 auto' }}>
      <h1>Transify API</h1>
      <p>This is the backend API for the <strong>Transify</strong> Chrome extension.</p>
      <p>
        The translation endpoint is available at{' '}
        <code style={{ background: '#f0f0f0', padding: '2px 6px', borderRadius: '4px' }}>
          POST /api/translate
        </code>
      </p>
    </main>
  );
}
