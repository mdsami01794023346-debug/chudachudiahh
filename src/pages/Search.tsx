// @ts-nocheck
import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { AnimeCard } from '../components/AnimeCard';
import { Search as SearchIcon, X } from 'lucide-react';
import { useAppStore } from '../store';

export function Search() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const initialQuery = searchParams.get('q') || '';
  const [query, setQuery] = useState(initialQuery);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const { searchHistory, addSearchHistory } = useAppStore();

  useEffect(() => {
    const q = searchParams.get('q');
    if (q !== null && q !== query) {
      setQuery(q);
    }
  }, [searchParams]);

  useEffect(() => {
    let active = true;
    if (query.length >= 2) {
      setLoading(true);
    } else {
      setLoading(false);
      setResults([]);
      setSuggestions([]);
    }

    const timer = setTimeout(async () => {
      if (query.length >= 2) {
        try {
          const [res, sugg] = await Promise.all([
            api.search(query),
            api.suggestions(query)
          ]);
          if (active) {
            setResults(res || []);
            setSuggestions(sugg || []);
          }
        } catch (error) {
          console.error('Failed to fetch search results:', error);
        } finally {
          if (active) {
            setLoading(false);
          }
        }
      }
    }, 500);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) {
      addSearchHistory(query.trim());
      setSearchParams({ q: query.trim() });
    }
  };

  return (
    <div className="min-h-screen pt-24 md:pt-28 px-4 max-w-7xl mx-auto pb-16">
      <form onSubmit={handleSearch} className="relative max-w-2xl mx-auto mb-12">
        <div className="relative flex items-center">
          <SearchIcon className="absolute left-4 text-gray-400" size={24} />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search anime, characters, studios..."
            className="w-full bg-card border border-white/10 rounded-full py-4 pl-12 pr-12 text-white placeholder-gray-500 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary text-lg shadow-xl"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-4 text-gray-400 hover:text-white"
            >
              <X size={20} />
            </button>
          )}
        </div>

        {suggestions.length > 0 && (
          <div className="absolute top-full left-0 right-0 mt-2 bg-[#0b1528]/95 backdrop-blur-xl border border-cyan-500/10 rounded-2xl shadow-2xl overflow-hidden z-50">
            {suggestions.map((s: any, i) => (
              <button
                key={i}
                type="button"
                onClick={() => { 
                  addSearchHistory(s.title);
                  setQuery(s.title);
                  setSuggestions([]);
                  navigate(`/anime/${s.id}`);
                }}
                className="w-full text-left px-6 py-3 hover:bg-[#00e5ff]/10 text-gray-300 hover:text-white transition-colors border-b border-white/5 last:border-0 flex items-center justify-between"
              >
                <span>{s.title}</span>
                {s.type && <span className="text-[10px] bg-[#00e5ff]/20 text-[#00e5ff] font-bold px-1.5 py-0.5 rounded uppercase">{s.type}</span>}
              </button>
            ))}
          </div>
        )}
      </form>

      {!query && searchHistory.length > 0 && (
        <div className="mb-12 max-w-2xl mx-auto">
          <h3 className="text-gray-400 font-medium mb-4">Recent Searches</h3>
          <div className="flex flex-wrap gap-2">
            {searchHistory.map((h, i) => (
              <button
                key={i}
                onClick={() => {
                  setQuery(h);
                  setSearchParams({ q: h });
                }}
                className="bg-card hover:bg-[#00e5ff]/10 border border-white/5 px-4 py-2 rounded-full text-sm text-gray-300 transition-colors"
              >
                {h}
              </button>
            ))}
          </div>
        </div>
      )}

      {loading ? (
        <div className="flex flex-col items-center justify-center mt-20 gap-4">
          <div className="relative w-16 h-16">
            <div className="absolute inset-0 rounded-full border-4 border-cyan-500/10 border-t-cyan-500 animate-spin" />
            <div className="absolute inset-2 rounded-full border-4 border-indigo-500/10 border-b-indigo-500 animate-spin [animation-duration:1.5s]" />
          </div>
          <p className="text-gray-400 font-medium animate-pulse">Searching galaxy database...</p>
        </div>
      ) : (
        <>
          {results.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-5 gap-4">
              {results.map((anime: any) => (
                <AnimeCard key={anime.id} anime={anime} />
              ))}
            </div>
          )}

          {query && query.length >= 2 && results.length === 0 && (
            <div className="text-center text-gray-500 mt-20">
              <p className="text-xl">No results found for "{query}"</p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
