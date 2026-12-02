import React, { useState, useEffect } from 'react';
import { MessageSquare, ThumbsUp, Send, Flag, Plus, Check, MapPin } from 'lucide-react';
import { api } from '../services/api';

export function CommunitySection({ currentUser, onOpenAuth }) {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState('all');
  const [activeLocality, setActiveLocality] = useState('all');

  // New Post form
  const [showAskForm, setShowAskForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [newCategory, setNewCategory] = useState('Hostel Help');
  const [newLocality, setNewLocality] = useState('Khandwa Road');
  const [submittingPost, setSubmittingPost] = useState(false);

  // Reply inputs by post ID
  const [replyTexts, setReplyTexts] = useState({});

  const loadPosts = async () => {
    setLoading(true);
    try {
      const res = await api.getCommunityPosts({
        category: activeCategory,
        locality: activeLocality
      });
      setPosts(res.data || []);
    } catch (err) {
      console.error('Error loading community posts:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPosts();
  }, [activeCategory, activeLocality]);

  const handleCreatePost = async (e) => {
    e.preventDefault();
    if (!newTitle.trim() || !newContent.trim()) return;
    setSubmittingPost(true);
    try {
      await api.createCommunityPost({
        title: newTitle,
        content: newContent,
        category: newCategory,
        locality_tag: newLocality
      });
      setNewTitle('');
      setNewContent('');
      setShowAskForm(false);
      loadPosts();
    } catch (err) {
      alert(err.message || 'Please login to post a question.');
    } finally {
      setSubmittingPost(false);
    }
  };

  const handleVote = async (postId) => {
    try {
      const res = await api.voteCommunityPost(postId);
      setPosts((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, upvotes: res.upvotes } : p))
      );
    } catch (err) {
      console.error('Vote failed:', err);
    }
  };

  const handleAddComment = async (e, postId) => {
    e.preventDefault();
    if (!currentUser) {
      onOpenAuth('login');
      return;
    }
    const text = (replyTexts[postId] || '').trim();
    if (!text) return;

    try {
      const res = await api.addCommunityComment(postId, text);
      setReplyTexts((prev) => ({ ...prev, [postId]: '' }));
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId
            ? { ...p, comments: [...(p.comments || []), res.data], comment_count: (p.comment_count || 0) + 1 }
            : p
        )
      );
    } catch (err) {
      alert(err.message || 'Failed to add reply');
    }
  };

  const handleReportPost = async (postId) => {
    try {
      await api.submitReport({
        target_type: 'post',
        target_id: postId,
        reason: 'Spam or inappropriate content'
      });
      alert('Post reported to NearU moderators.');
      loadPosts();
    } catch (err) {
      console.error('Report error:', err);
    }
  };

  const categories = ['all', 'Hostel Help', 'Mess & Food', 'Area Advice', 'Roommate Search', 'Buy/Sell'];

  return (
    <section id="community" className="py-20 sm:py-24 bg-[#FAF8F5] relative border-t border-black/[0.05]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-stone-900 text-[#D2FC00] text-xs font-bold uppercase tracking-wider mb-3">
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Indore Student Townsquare</span>
            </div>
            <h2 className="text-3xl sm:text-5xl font-extrabold font-display tracking-tight text-[#121417]">
              Community Local Q&A.
            </h2>
          </div>

          <button
            onClick={() => {
              if (!currentUser) {
                onOpenAuth('login');
              } else {
                setShowAskForm(!showAskForm);
              }
            }}
            className="px-5 py-3 rounded-2xl bg-[#121417] hover:bg-black text-white text-xs sm:text-sm font-extrabold flex items-center gap-2 cursor-pointer self-start md:self-auto shadow-sm"
          >
            <Plus className="w-4 h-4 text-[#D2FC00]" />
            <span>Ask Indore Seniors</span>
          </button>
        </div>

        {/* Ask Form Collapse */}
        {showAskForm && (
          <form
            onSubmit={handleCreatePost}
            className="bg-white rounded-3xl p-6 border border-stone-300 shadow-md mb-8 space-y-4"
          >
            <h3 className="text-lg font-extrabold font-display text-stone-900">
              Ask a Question to Indore Students & Residents
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Question title (e.g. Best late-night library near Bhawarkua?)"
                className="sm:col-span-1 px-3.5 py-2.5 rounded-xl bg-stone-50 border border-stone-200 font-semibold"
              />
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl bg-stone-50 border border-stone-200 font-bold"
              >
                <option value="Hostel Help">Hostel Help</option>
                <option value="Mess & Food">Mess & Food</option>
                <option value="Area Advice">Area Advice</option>
                <option value="Roommate Search">Roommate Search</option>
                <option value="Buy/Sell">Second-Hand Books / Cooler</option>
              </select>
              <select
                value={newLocality}
                onChange={(e) => setNewLocality(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl bg-stone-50 border border-stone-200 font-bold"
              >
                <option value="Khandwa Road">Khandwa Road (IET-DAVV)</option>
                <option value="Bhawarkua">Bhawarkua</option>
                <option value="Vijay Nagar">Vijay Nagar</option>
                <option value="Rau">Rau</option>
                <option value="Vallabh Nagar">Vallabh Nagar (SGSITS)</option>
                <option value="All Indore">All Indore</option>
              </select>
            </div>
            <textarea
              rows={3}
              required
              value={newContent}
              onChange={(e) => setNewContent(e.target.value)}
              placeholder="Include details like budget, college gate, or timings so seniors can give accurate local answers..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-stone-50 border border-stone-200 text-xs sm:text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAskForm(false)}
                className="px-4 py-2 rounded-xl bg-stone-100 text-stone-700 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingPost}
                className="px-5 py-2 rounded-xl bg-[#121417] text-[#D2FC00] text-xs font-extrabold cursor-pointer"
              >
                {submittingPost ? 'Posting...' : 'Publish Question'}
              </button>
            </div>
          </form>
        )}

        {/* Filter Chips */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-8">
          <div className="flex flex-wrap items-center gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  activeCategory === cat
                    ? 'bg-[#121417] text-[#D2FC00]'
                    : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-100'
                }`}
              >
                {cat === 'all' ? 'All Topics' : cat}
              </button>
            ))}
          </div>

          <select
            value={activeLocality}
            onChange={(e) => setActiveLocality(e.target.value)}
            className="px-3.5 py-1.5 rounded-xl bg-white border border-stone-200 text-xs font-bold text-stone-800 cursor-pointer"
          >
            <option value="all">All Localities</option>
            <option value="Khandwa Road">Khandwa Road</option>
            <option value="Bhawarkua">Bhawarkua</option>
            <option value="Vijay Nagar">Vijay Nagar</option>
            <option value="Rau">Rau</option>
            <option value="Vallabh Nagar">Vallabh Nagar</option>
          </select>
        </div>

        {/* Posts List */}
        {loading ? (
          <div className="bg-white rounded-3xl p-10 border border-stone-200 text-center text-sm font-bold text-stone-500">
            Loading Indore student discussions...
          </div>
        ) : (
          <div className="space-y-5">
            {posts.map((post) => (
              <div
                key={post.id}
                className="bg-white rounded-3xl p-6 border border-stone-200/90 shadow-xs"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1.5 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-md bg-stone-900 text-[#D2FC00] text-[10px] font-extrabold uppercase">
                        {post.category}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-md bg-stone-100 text-stone-700 text-[10px] font-bold">
                        📍 {post.locality_tag}
                      </span>
                      <span className="text-xs text-stone-400">
                        Posted by <strong className="text-stone-700">{post.author_name}</strong> ({post.author_type})
                      </span>
                    </div>
                    <h3 className="text-lg sm:text-xl font-extrabold font-display text-stone-900">
                      {post.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-stone-700 leading-relaxed">
                      {post.content}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleVote(post.id)}
                      className="px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                    >
                      <ThumbsUp className="w-3.5 h-3.5" />
                      <span>{post.upvotes}</span>
                    </button>
                    <button
                      onClick={() => handleReportPost(post.id)}
                      title="Report thread"
                      className="p-1.5 rounded-xl text-stone-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Flag className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Replies / Comments */}
                <div className="mt-5 pt-4 border-t border-stone-100 space-y-3">
                  {(post.comments || []).map((c) => (
                    <div key={c.id} className="bg-stone-50 rounded-2xl p-3.5 border border-stone-200/60 text-xs">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-extrabold text-stone-900">{c.author_name}</span>
                        <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                          Local Reply
                        </span>
                      </div>
                      <p className="text-stone-700 leading-relaxed">{c.content}</p>
                    </div>
                  ))}

                  {/* Add Reply Input */}
                  <form onSubmit={(e) => handleAddComment(e, post.id)} className="flex items-center gap-2 pt-1">
                    <input
                      type="text"
                      value={replyTexts[post.id] || ''}
                      onChange={(e) => setReplyTexts({ ...replyTexts, [post.id]: e.target.value })}
                      placeholder={currentUser ? 'Write a helpful local answer...' : 'Login to reply to this thread...'}
                      className="flex-1 px-3.5 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs focus:outline-none focus:border-stone-900"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-[#121417] text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <span>Reply</span>
                      <Send className="w-3 h-3 text-[#D2FC00]" />
                    </button>
                  </form>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
