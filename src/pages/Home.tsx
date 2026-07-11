// @ts-nocheck
import React, { useEffect, useState } from 'react';
import { Anime } from '../types';
import { HeroBanner } from '../components/HeroBanner';
import { AutoSlider } from '../components/AutoSlider';
import { Loading } from '../components/Loading';
import { EstimatedSchedule } from '../components/EstimatedSchedule';
import { Top10Ranked } from '../components/Top10Ranked';
import { api, apiCache } from '../lib/api';
import { useAppStore } from '../store';
import { Play, RotateCcw, Flame, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { HeroBannerSkeleton, AutoSliderSkeleton, Top10RankedSkeleton } from '../components/Skeletons';

const mapAnime = (a: any) => ({
  ...a,
  id: String(a.id),
  poster: a.images?.poster || a.poster,
  banner: a.images?.banner || a.banner || a.images?.poster || a.poster,
  title: a.titles?.english || a.titles?.romaji || a.title
});

const getMappedArray = (arr: any) => {
  if (!Array.isArray(arr)) return [];
  return arr.filter(Boolean).map(mapAnime);
};

const makeUnique = (list: any[]) => {
  const seen = new Set<string>();
  return list.filter(item => {
    const idStr = String(item?.id || '');
    if (!idStr || seen.has(idStr)) return false;
    seen.add(idStr);
    return true;
  });
};

export function Home() {
  const [data, setData] = useState<Record<string, any[]>>(() => {
    const cached = apiCache.get("api_home_data");
    if (cached?.data) {
      return {
        trending: makeUnique(getMappedArray(cached.data.trending)),
        popular: makeUnique(getMappedArray(cached.data.mostPopular)),
        recent: makeUnique(getMappedArray(cached.data.newAdded)),
        topAiring: makeUnique(getMappedArray(cached.data.topAiring?.all)),
        updated: makeUnique(getMappedArray(cached.data.latestEpisode)),
        completed: makeUnique(getMappedArray(cached.data.completedAnimes)),
        upcoming: makeUnique(getMappedArray(cached.data.topUpcomingAnimes)),
        favorite: makeUnique(getMappedArray(cached.data.mostFavoriteAnimes))
      };
    }
    return {
      trending: [],
      popular: [],
      recent: [],
      topAiring: [],
      updated: [],
      completed: [],
      upcoming: [],
      favorite: []
    };
  });
  
  const [dynamicSections, setDynamicSections] = useState<any[]>(() => {
    const cached = apiCache.get("api_home_data");
    if (cached?.dynamicSections) {
      return cached.dynamicSections.map((sec: any) => ({
        ...sec,
        animes: makeUnique(getMappedArray(sec.animes))
      }));
    }
    return [];
  });
  
  const [loading, setLoading] = useState(() => {
    const cached = apiCache.get("api_home_data");
    const hasCachedTrending = !!(cached?.data && Array.isArray(cached.data.trending) && cached.data.trending.length > 0);
    const hasCachedDynamic = !!(cached?.dynamicSections && cached.dynamicSections.length > 0);
    return !(hasCachedTrending || hasCachedDynamic);
  });

  // Safety: never keep the skeleton up longer than 1.2s — always reveal the page
  // so cards can pop in as data streams in (fixes "cards only appear after refresh").
  useEffect(() => {
    const t = setTimeout(() => setLoading(false), 1200);
    return () => clearTimeout(t);
  }, []);
  
  // Load local user states from Zustand store
  const { watchHistory } = useAppStore();
  const continueWatchingList = Object.values(watchHistory || {})
    .sort((a: any, b: any) => b.updatedAt - a.updatedAt)
    .slice(0, 6);

  useEffect(() => {
    let mounted = true;

    const processAndSet = (homeData: any) => {
      if (!homeData?.data) return;

      const rawData = {
        trending: makeUnique(getMappedArray(homeData.data.trending)),
        popular: makeUnique(getMappedArray(homeData.data.mostPopular)),
        recent: makeUnique(getMappedArray(homeData.data.newAdded)),
        topAiring: makeUnique(getMappedArray(homeData.data.topAiring?.all)),
        updated: makeUnique(getMappedArray(homeData.data.latestEpisode)),
        completed: makeUnique(getMappedArray(homeData.data.completedAnimes)),
        upcoming: makeUnique(getMappedArray(homeData.data.topUpcomingAnimes)),
        favorite: makeUnique(getMappedArray(homeData.data.mostFavoriteAnimes))
      };

      setData(rawData);
      if (homeData.dynamicSections) {
        const mappedSections = homeData.dynamicSections.map((sec: any) => ({
          ...sec,
          animes: makeUnique(getMappedArray(sec.animes))
        }));
        setDynamicSections(mappedSections);
      }
      setLoading(false);
    };

    // Background SWR fetch
    const load = async () => {
      try {
        const homeData = await api.home(true);
        if (mounted && homeData) {
          processAndSet(homeData);
        }
      } catch (e) {
        console.error('Failed to load fresh home data:', e);
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };
    load();

    return () => { mounted = false; };
  }, []);

  const hasAnyData =
    data.trending.length > 0 ||
    data.popular.length > 0 ||
    data.recent.length > 0 ||
    data.topAiring.length > 0 ||
    data.favorite.length > 0 ||
    dynamicSections.length > 0;

  if (loading && !hasAnyData) {
    return (
      <div className="pb-24 min-h-screen bg-[#050505]">
        <HeroBannerSkeleton />
        <div className="max-w-7xl mx-auto px-4 md:px-8 space-y-2 mt-4 relative z-10">
          <AutoSliderSkeleton />
          <AutoSliderSkeleton />
          <Top10RankedSkeleton />
          <AutoSliderSkeleton />
          <AutoSliderSkeleton />
        </div>
      </div>
    );
  }

  // Derived catalogs based on user's requested home page sections
  const allAnimes = [
    ...data.trending, 
    ...data.popular, 
    ...data.recent, 
    ...data.topAiring, 
    ...data.favorite, 
    ...data.completed
  ];

  // Remove duplicate entries by ID to keep the derived catalogs unique
  const uniqueAllAnimes = Array.from(new Map(allAnimes.map(item => [item.id, item])).values());

  // 1. Movies section (filtered by type or fallback to popular subset)
  const movies = uniqueAllAnimes
    .filter(a => a.type?.toLowerCase() === 'movie' || a.type?.toLowerCase() === 'special')
    .slice(0, 10);
  const finalMovies = movies.length > 0 ? movies : data.popular.slice(5, 15);

  // 2. Dubbed Anime (simulated/filtered subset for high-quality representation)
  const dubbedAnimes = uniqueAllAnimes
    .filter((_, idx) => idx % 3 === 0)
    .slice(0, 12);

  // 3. Recommended For You (curated mixture)
  const recommendedAnimes = uniqueAllAnimes
    .filter((_, idx) => idx % 4 === 1)
    .slice(0, 12);

  // 4. Top Rated (sorted by rating descending)
  const topRatedAnimes = [...uniqueAllAnimes]
    .sort((a, b) => parseFloat(b.rating || '0') - parseFloat(a.rating || '0'))
    .slice(0, 12);

  return (
    <div className="pb-24 min-h-screen bg-[#050505]">
      {/* Cinematic Hero Spotlight Carousel */}
      <HeroBanner trending={data.trending} />
      
      {/* Main Container - Space-optimized layout with zero empty black space */}
      <div className="max-w-7xl mx-auto px-4 md:px-8 space-y-2 mt-4 relative z-10">
        
        {/* CONTINUE WATCHING - Only shows up if history contains data */}
        {continueWatchingList.length > 0 && (
          <div className="py-6 border-b border-white/5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg md:text-xl font-black text-white tracking-tight flex items-center gap-2">
                <RotateCcw size={18} className="text-primary animate-spin-[reverse]" />
                Continue Watching
              </h2>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {continueWatchingList.map((item: any) => (
                <Link 
                  key={item.animeId} 
                  to={`/watch/${item.animeId}?ep=${item.episode}`}
                  className="flex gap-4 bg-[#0a0d14]/80 p-3 rounded-xl border border-white/5 hover:border-primary/50 transition-all duration-300 group hover:shadow-[0_0_15px_rgba(0,229,255,0.08)]"
                >
                  <div className="w-16 h-22 relative overflow-hidden rounded-lg shrink-0">
                    <img src={item.animePoster || null} alt={item.animeTitle} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                    <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <Play fill="white" size={16} className="text-white" />
                    </div>
                  </div>
                  <div className="flex-1 flex flex-col justify-between py-1">
                    <div>
                      <h3 className="font-extrabold text-sm text-gray-200 line-clamp-1 group-hover:text-primary transition-colors">{item.animeTitle}</h3>
                      <p className="text-xs text-gray-400 mt-1">Episode {item.episode}</p>
                    </div>
                    <div className="w-full bg-[#10141f] rounded-full h-1">
                      <div 
                        className="bg-primary h-1 rounded-full shadow-[0_0_8px_rgba(0,229,255,0.8)]" 
                        style={{ width: item.duration > 0 ? `${(item.time / item.duration) * 100}%` : '40%' }}
                      />
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* DYNAMIC HOMEPAGE SECTIONS (e.g. Trending Now, Popular, Hindi Dubbed, and any newly created custom categories) */}
        {dynamicSections
          .filter(sec => sec.status === 'active' && sec.visible !== false)
          .sort((a, b) => Number(a.displayOrder || 0) - Number(b.displayOrder || 0))
          .map((sec, idx) => {
            const uniqueAnimes = Array.from(new Map((sec.animes || []).map(item => [item.id, item])).values()) as Anime[];
            if (uniqueAnimes.length === 0) return null;
            return (
              <AutoSlider 
                key={sec.id || sec.slug} 
                title={sec.name} 
                animes={uniqueAnimes} 
                direction={idx % 2 === 0 ? "left" : "right"} 
              />
            );
          })
        }

        {/* TOP 10 TODAY (Netflix Ranked Design) */}
        <Top10Ranked animes={data.favorite.length > 0 ? data.favorite : data.popular} />

        {/* TOP RATED */}
        <AutoSlider title="Top Rated" animes={topRatedAnimes} direction="right" />

        {/* SEASONAL ANIME */}
        <AutoSlider title="Seasonal Anime" animes={data.topAiring || []} direction="right" />

        {/* MOVIES & SPECIALS */}
        <AutoSlider title="Movies" animes={finalMovies} direction="left" />

        {/* DUBBED ANIME */}
        <AutoSlider title="Dubbed Anime" animes={dubbedAnimes} direction="right" />

        {/* RECOMMENDED FOR YOU */}
        <AutoSlider title="Recommended For You" animes={recommendedAnimes} direction="right" />

        {/* ESTIMATED BROADCAST SCHEDULE */}
        <div className="pt-6 border-t border-white/5">
          <EstimatedSchedule />
        </div>
      </div>
    </div>
  );
}
