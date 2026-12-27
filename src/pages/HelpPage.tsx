import React, { useMemo, useState } from 'react';
import { ArrowRight, ChevronDown, Search } from 'lucide-react';
import { MarketingHeader } from '../components/layout/MarketingHeader';
import { MarketingFooter } from '../components/layout/MarketingFooter';
import { HELP_SECTIONS } from '../data/commercialPagesContent';
import { Link, useRouter } from '../lib/RouterContext';

export function HelpPage() {
  const { navigate } = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSectionId, setSelectedSectionId] = useState<string>('all');
  const [openItemId, setOpenItemId] = useState<string>(HELP_SECTIONS[0].items[0].id);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredSections = useMemo(() => {
    return HELP_SECTIONS.filter(
      (section) => selectedSectionId === 'all' || section.id === selectedSectionId,
    )
      .map((section) => {
        if (!normalizedQuery) return section;
        const matchingItems = section.items.filter(
          (item) =>
            item.question.toLowerCase().includes(normalizedQuery) ||
            item.answer.toLowerCase().includes(normalizedQuery) ||
            section.title.toLowerCase().includes(normalizedQuery),
        );
        return { ...section, items: matchingItems };
      })
      .filter((section) => section.items.length > 0);
  }, [normalizedQuery, selectedSectionId]);

  const totalMatches = filteredSections.reduce((sum, s) => sum + s.items.length, 0);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F8F6] text-[#0D0F12]">
      <MarketingHeader />

      <main className="flex-1 bg-[linear-gradient(135deg,#F0FDF4_0%,#DCFCE7_100%)]">
        {/* Hero */}
        <section className="py-14 lg:py-20 bg-transparent border-b border-[#BBF7D0]/80">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-5">
            <span className="inline-block px-3.5 py-1.5 rounded-full bg-[#FDE047] text-[#0D0F12] text-xs font-extrabold tracking-wider uppercase">
              Help Centre
            </span>
            <h1 className="font-heading text-4xl sm:text-5xl font-extrabold text-[#0D0F12] tracking-tight leading-tight">
              Answers on plans, storefronts, orders &amp; compliance
            </h1>
            <p className="text-base sm:text-lg text-[#525866] leading-relaxed max-w-2xl mx-auto">
              Clear, plain-language documentation for getting started with HUSTLE HUB, understanding
              Starter vs Pro, and navigating sandbox availability.
            </p>

            {/* Search */}
            <div className="max-w-xl mx-auto pt-2">
              <label htmlFor="help-search-input" className="sr-only">
                Search Help Centre articles
              </label>
              <div className="relative">
                <Search
                  className="w-4 h-4 text-[#525866] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="help-search-input"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search topics (e.g. pricing, virtual numbers, sandbox, refunds)..."
                  className="w-full rounded-full bg-white border border-[#BBF7D0] pl-11 pr-5 py-3 text-sm text-[#0D0F12] placeholder:text-[#525866] focus:outline-none focus:ring-2 focus:ring-[#0D0F12] shadow-xs"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Category Filters & Accordion Sections */}
        <section className="py-12 lg:py-16">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div
              className="flex flex-wrap items-center gap-2"
              role="group"
              aria-label="Filter help topics"
            >
              <button
                type="button"
                onClick={() => setSelectedSectionId('all')}
                className={[
                  'px-3.5 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer',
                  selectedSectionId === 'all'
                    ? 'bg-[#0D0F12] text-white'
                    : 'bg-white border border-[#E5E5E0] text-[#525866] hover:text-[#0D0F12]',
                ].join(' ')}
              >
                All Topics ({HELP_SECTIONS.length})
              </button>
              {HELP_SECTIONS.map((section) => {
                const isActive = selectedSectionId === section.id;
                return (
                  <button
                    key={section.id}
                    type="button"
                    onClick={() => setSelectedSectionId(section.id)}
                    className={[
                      'px-3.5 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer',
                      isActive
                        ? 'bg-[#0D0F12] text-white'
                        : 'bg-white border border-[#E5E5E0] text-[#525866] hover:text-[#0D0F12]',
                    ].join(' ')}
                  >
                    {section.title}
                  </button>
                );
              })}
            </div>

            {filteredSections.length === 0 ? (
              <div className="rounded-[20px] bg-white border border-[#E5E5E0] p-10 text-center space-y-3">
                <p className="font-heading text-lg font-bold text-[#0D0F12]">
                  No matching help articles found
                </p>
                <p className="text-sm text-[#525866]">
                  Try another search keyword or reset the topic filter to browse all {HELP_SECTIONS.length}{' '}
                  categories.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedSectionId('all');
                  }}
                  className="inline-flex items-center justify-center rounded-full bg-[#0D0F12] text-white px-5 py-2.5 text-xs font-semibold cursor-pointer"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="space-y-8">
                {normalizedQuery && (
                  <p className="text-xs font-medium text-[#525866]">
                    Showing {totalMatches} {totalMatches === 1 ? 'answer' : 'answers'} for “{searchQuery.trim()}”
                  </p>
                )}

                {filteredSections.map((section) => (
                  <section
                    key={section.id}
                    id={section.id}
                    className="scroll-mt-24 space-y-3"
                  >
                    <div>
                      <h2 className="font-heading text-2xl font-extrabold text-[#0D0F12]">
                        {section.title}
                      </h2>
                      <p className="text-sm text-[#525866] mt-1">{section.summary}</p>
                    </div>

                    <div className="rounded-[20px] bg-white border border-[#BBF7D0] divide-y divide-[#E5E5E0] shadow-xs">
                      {section.items.map((item) => {
                        const isOpen = Boolean(normalizedQuery) || openItemId === item.id;
                        const panelId = `${item.id}-panel`;
                        const buttonId = `${item.id}-button`;

                        return (
                          <div key={item.id}>
                            <button
                              id={buttonId}
                              type="button"
                              aria-expanded={isOpen}
                              aria-controls={panelId}
                              onClick={() =>
                                setOpenItemId((prev) => (prev === item.id ? '' : item.id))
                              }
                              className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 hover:bg-[#F8F8F6] transition-colors cursor-pointer first:rounded-t-[20px] last:rounded-b-[20px]"
                            >
                              <span className="font-heading text-sm sm:text-base font-bold text-[#0D0F12]">
                                {item.question}
                              </span>
                              <ChevronDown
                                className={`w-4 h-4 text-[#525866] shrink-0 transition-transform duration-150 ${
                                  isOpen ? 'rotate-180' : ''
                                }`}
                                aria-hidden="true"
                              />
                            </button>
                            {isOpen && (
                              <div
                                id={panelId}
                                role="region"
                                aria-labelledby={buttonId}
                                className="px-6 pb-5 text-sm text-[#525866] leading-relaxed"
                              >
                                {item.answer}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            )}

            {/* Footer Navigation CTA */}
            <div className="pt-6">
              <div className="rounded-[24px] bg-[#0D0F12] text-white p-8 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                <div className="space-y-2 max-w-xl">
                  <h2 className="font-heading text-2xl font-extrabold text-white">
                    Explore plans or learn more about HUSTLE HUB
                  </h2>
                  <p className="text-sm text-[#D1D5DB]">
                    Review <Link to="/pricing" className="text-[#FDE047] underline font-semibold">Starter &amp; Pro pricing</Link>{' '}
                    or read our <Link to="/about" className="text-[#FDE047] underline font-semibold">platform overview</Link>.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/signup')}
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-[#FDE047] text-[#0D0F12] hover:bg-[#FACC15] px-7 py-3.5 text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Open Your Store</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
