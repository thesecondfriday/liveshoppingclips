import Link from 'next/link';
import SubmitStream from '@/components/SubmitStream';

export default function HomePage() {
  return (
    <div className="min-h-screen bg-gray-950">
      {/* Header */}
      <header className="border-b border-gray-800/50">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <Link href="/" className="text-xl font-bold text-white">
            Clip<span className="text-violet-500">Engine</span>
          </Link>
          <div className="flex items-center gap-4">
            <Link
              href="/login"
              className="text-gray-400 hover:text-white text-sm transition-colors"
            >
              Sign In
            </Link>
            <Link
              href="/signup"
              className="bg-violet-600 hover:bg-violet-700 text-white text-sm px-4 py-2 rounded-lg transition-colors"
            >
              Get Started
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <main className="max-w-6xl mx-auto px-4">
        <section className="py-24 text-center">
          <div className="inline-flex items-center gap-2 bg-violet-500/10 border border-violet-500/20 rounded-full px-4 py-1.5 mb-6">
            <div className="w-2 h-2 bg-violet-500 rounded-full animate-pulse" />
            <span className="text-violet-400 text-sm">AI-Powered Clip Generation</span>
          </div>

          <h1 className="text-4xl sm:text-5xl md:text-6xl font-bold text-white leading-tight max-w-4xl mx-auto">
            Turn your live streams into{' '}
            <span className="text-violet-500">viral clips</span>{' '}
            automatically
          </h1>

          <p className="text-gray-400 text-lg mt-6 max-w-2xl mx-auto">
            Paste a link to your live selling stream and our AI will analyze it,
            find the highest-value selling moments, and generate ready-to-post
            short-form video clips.
          </p>

          <div className="mt-10">
            <SubmitStream />
          </div>
        </section>

        {/* How it works */}
        <section className="py-16 border-t border-gray-800/50">
          <h2 className="text-2xl font-bold text-white text-center mb-12">
            How it works
          </h2>

          <div className="grid md:grid-cols-3 gap-8">
            <div className="text-center">
              <div className="w-12 h-12 bg-violet-500/10 rounded-xl flex items-center justify-center mx-auto mb-4">
                <svg className="w-6 h-6 text-violet-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                </svg>
              </div>
              <h3 className="text-white font-semibold mb-2">1. Paste a link</h3>
              <p className="text-gray-400 text-sm">
                Drop in the URL to any completed live stream — YouTube, TikTok,
                Facebook, and more.
              </p>
            </div>

            <div className="text-center">
              <div className="w-12 h-12 bg-violet-500/10 rounded-xl flex items-center justify-center mx-auto mb-4">
                <svg className="w-6 h-6 text-violet-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
              </div>
              <h3 className="text-white font-semibold mb-2">2. AI analyzes</h3>
              <p className="text-gray-400 text-sm">
                Our AI transcribes, scores audio energy, detects selling keywords,
                and picks the best moments.
              </p>
            </div>

            <div className="text-center">
              <div className="w-12 h-12 bg-violet-500/10 rounded-xl flex items-center justify-center mx-auto mb-4">
                <svg className="w-6 h-6 text-violet-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
              </div>
              <h3 className="text-white font-semibold mb-2">3. Get clips</h3>
              <p className="text-gray-400 text-sm">
                Download vertical, square, and landscape versions with captions —
                ready to post on any platform.
              </p>
            </div>
          </div>
        </section>

        {/* Categories */}
        <section className="py-16 border-t border-gray-800/50">
          <h2 className="text-2xl font-bold text-white text-center mb-12">
            AI detects your best moments
          </h2>

          <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-4">
            {[
              {
                name: 'Sold Moments',
                desc: '"SOLD!" energy, auction wins, sale completions',
                color: 'bg-red-500',
              },
              {
                name: 'Product Reveals',
                desc: 'First looks, unboxings, and product showcases',
                color: 'bg-purple-500',
              },
              {
                name: 'Bidding Wars',
                desc: 'Competitive bidding with escalating excitement',
                color: 'bg-orange-500',
              },
              {
                name: 'Price Drops',
                desc: 'Deal reveals and price reduction announcements',
                color: 'bg-green-500',
              },
              {
                name: 'Reactions',
                desc: 'Genuine excitement, surprise, and audience energy',
                color: 'bg-yellow-500',
              },
              {
                name: 'Highlights',
                desc: 'Other notable moments worth sharing',
                color: 'bg-blue-500',
              },
            ].map((cat) => (
              <div
                key={cat.name}
                className="bg-gray-900 border border-gray-800 rounded-xl p-4"
              >
                <div className="flex items-center gap-2 mb-2">
                  <div className={`w-3 h-3 rounded-full ${cat.color}`} />
                  <h3 className="text-white font-medium text-sm">{cat.name}</h3>
                </div>
                <p className="text-gray-500 text-xs">{cat.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Footer */}
        <footer className="border-t border-gray-800/50 py-8 text-center">
          <p className="text-gray-600 text-sm">
            ClipEngine — AI-Powered Live Seller Clip Engine
          </p>
        </footer>
      </main>
    </div>
  );
}
