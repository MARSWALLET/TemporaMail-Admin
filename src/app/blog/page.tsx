'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import {
  adminApi,
  AdminApiError,
  canAccess,
  type BlogPostRow,
} from '@/lib/adminApi';
import { useAdminAuth } from '@/components/AdminAuthProvider';

const PUBLIC_SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, '') || 'https://temporamail.site';

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

function formatDate(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString();
}

export default function AdminBlogPage() {
  const { admin } = useAdminAuth();
  const canWrite = admin ? canAccess(admin.role, 'blog:write') : false;

  const [posts, setPosts] = useState<BlogPostRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Editor state
  const [editingId, setEditingId] = useState<number | null>(null);
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [excerpt, setExcerpt] = useState('');
  const [content, setContent] = useState('');
  const [coverImage, setCoverImage] = useState('');
  const [author, setAuthor] = useState('TemporaMail Team');
  const [tagsText, setTagsText] = useState('');
  const [published, setPublished] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const loadPosts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { posts: rows } = await adminApi.listBlogPosts();
      setPosts(rows);
    } catch (err) {
      setError(
        err instanceof AdminApiError ? `${err.code}: ${err.message}` : 'Failed to load blog posts.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPosts();
  }, [loadPosts]);

  function resetForm() {
    setEditingId(null);
    setTitle('');
    setSlug('');
    setSlugTouched(false);
    setExcerpt('');
    setContent('');
    setCoverImage('');
    setAuthor('TemporaMail Team');
    setTagsText('');
    setPublished(true);
  }

  function startEdit(post: BlogPostRow) {
    setEditingId(post.id);
    setTitle(post.title);
    setSlug(post.slug);
    setSlugTouched(true);
    setExcerpt(post.excerpt);
    setContent(post.content);
    setCoverImage(post.coverImage);
    setAuthor(post.author);
    setTagsText(post.tags.join(', '));
    setPublished(post.published);
    setError(null);
    setSuccessMsg(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!canWrite) return;

    const tags = tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 10);

    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const payload = {
        title: title.trim(),
        ...(slug.trim() ? { slug: slugify(slug.trim()) } : {}),
        excerpt: excerpt.trim(),
        content: content.trim(),
        coverImage: coverImage.trim(),
        author: author.trim() || 'TemporaMail Team',
        tags,
        published,
      };

      if (editingId !== null) {
        const updated = await adminApi.updateBlogPost(editingId, payload);
        setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
        setSuccessMsg(`Updated "${updated.title}".`);
        resetForm();
      } else {
        const created = await adminApi.createBlogPost(payload);
        setPosts((prev) => [created, ...prev]);
        setSuccessMsg(`Created "${created.title}" (${created.published ? 'Published' : 'Draft'}).`);
        resetForm();
      }
    } catch (err) {
      setError(
        err instanceof AdminApiError ? `${err.code}: ${err.message}` : 'Failed to save blog post.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleTogglePublish(post: BlogPostRow) {
    if (!canWrite) return;
    setError(null);
    try {
      const updated = await adminApi.updateBlogPost(post.id, { published: !post.published });
      setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      setSuccessMsg(
        updated.published
          ? `Published "${updated.title}" — now live & included in sitemap.xml.`
          : `Unpublished "${updated.title}" (moved to draft).`,
      );
    } catch (err) {
      setError(
        err instanceof AdminApiError ? `${err.code}: ${err.message}` : 'Failed to update status.',
      );
    }
  }

  async function handleDelete(post: BlogPostRow) {
    if (!canWrite) return;
    if (!window.confirm(`Delete blog post "${post.title}" permanently?`)) return;
    setError(null);
    try {
      await adminApi.deleteBlogPost(post.id);
      setPosts((prev) => prev.filter((p) => p.id !== post.id));
      if (editingId === post.id) resetForm();
      setSuccessMsg(`Deleted "${post.title}".`);
    } catch (err) {
      setError(
        err instanceof AdminApiError ? `${err.code}: ${err.message}` : 'Failed to delete post.',
      );
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Blog Posts
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Publish SEO articles on TemporaMail. Published posts appear on <code>/blog</code> and
            automatically update <code>/sitemap.xml</code>.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadPosts()}
          disabled={loading}
          className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-xs transition hover:border-blue-300 hover:text-blue-600 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Create / Edit Post Form */}
      <section className="tm-card rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {editingId !== null ? (
              <Pencil className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            ) : (
              <Plus className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            )}
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              {editingId !== null ? `Edit Post #${editingId}` : 'Write New Blog Post'}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {editingId !== null && (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
              >
                <X className="h-3.5 w-3.5" />
                Cancel Edit
              </button>
            )}
            {!canWrite && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
                <Lock className="h-3.5 w-3.5" />
                Read-only ({admin?.role ?? 'viewer'})
              </span>
            )}
          </div>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Title
              </label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={240}
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (!slugTouched) setSlug(slugify(e.target.value));
                }}
                placeholder="How Disposable Email Protects Your Privacy"
                disabled={!canWrite || submitting}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                URL Slug
              </label>
              <input
                type="text"
                value={slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(e.target.value);
                }}
                placeholder="how-disposable-email-protects-privacy"
                disabled={!canWrite || submitting}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 font-mono text-sm text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Excerpt (shown in blog cards &amp; SEO meta description)
            </label>
            <input
              type="text"
              maxLength={600}
              value={excerpt}
              onChange={(e) => setExcerpt(e.target.value)}
              placeholder="A short 1–2 sentence summary of the article..."
              disabled={!canWrite || submitting}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Author
              </label>
              <input
                type="text"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                disabled={!canWrite || submitting}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Tags (comma separated)
              </label>
              <input
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="privacy, otp, security"
                disabled={!canWrite || submitting}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Cover Image URL (optional)
              </label>
              <input
                type="url"
                value={coverImage}
                onChange={(e) => setCoverImage(e.target.value)}
                placeholder="https://..."
                disabled={!canWrite || submitting}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Article Content (supports headings with <code>## </code>, bullet lists with{' '}
              <code>- </code>, and paragraphs)
            </label>
            <textarea
              required
              minLength={10}
              rows={9}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={`## Why use a disposable email?\n\nKeep your primary inbox free from spam and data breaches...\n\n- Instant one-click addresses\n- Automatic OTP extraction\n- Zero tracking pixels`}
              disabled={!canWrite || submitting}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={published}
                onChange={(e) => setPublished(e.target.checked)}
                disabled={!canWrite || submitting}
                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              Publish immediately (visible on /blog &amp; /sitemap.xml)
            </label>

            <button
              type="submit"
              disabled={!canWrite || submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-blue-700 disabled:opacity-50"
            >
              {editingId !== null ? <CheckCircle2 className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {submitting ? 'Saving…' : editingId !== null ? 'Update Post' : 'Save Post'}
            </button>
          </div>
        </form>
      </section>

      {/* Posts Table */}
      <section className="tm-card overflow-hidden rounded-2xl">
        <div className="flex items-center justify-between border-b border-slate-200/80 px-6 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              All Posts
            </h2>
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            {posts.length} total
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200/80 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
                <th className="px-6 py-3">Title &amp; Slug</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3">Published</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
              {loading ? (
                <tr>
                  <td colSpan={4} className="px-6 py-8 text-center text-slate-500">
                    Loading posts…
                  </td>
                </tr>
              ) : posts.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-6 py-8 text-center text-slate-500">
                    No blog posts yet. Write your first SEO article above!
                  </td>
                </tr>
              ) : (
                posts.map((post) => (
                  <tr
                    key={post.id}
                    className="transition hover:bg-blue-50/40 dark:hover:bg-slate-800/40"
                  >
                    <td className="px-6 py-3.5">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">
                        {post.title}
                      </p>
                      <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                        /blog/{post.slug}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-6 py-3.5">
                      {post.published ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                          Published
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                          <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
                          Draft
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-6 py-3.5 text-xs text-slate-500 dark:text-slate-400">
                      {formatDate(post.publishedAt)}
                    </td>
                    <td className="whitespace-nowrap px-6 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {post.published && (
                          <a
                            href={`${PUBLIC_SITE_URL}/blog/${post.slug}`}
                            target="_blank"
                            rel="noreferrer"
                            title="View live post"
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:border-blue-300 hover:text-blue-600 dark:border-slate-700 dark:text-slate-300"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                        {canWrite && (
                          <>
                            <button
                              type="button"
                              onClick={() => void handleTogglePublish(post)}
                              title={post.published ? 'Unpublish' : 'Publish'}
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:border-blue-300 hover:text-blue-600 dark:border-slate-700 dark:text-slate-300"
                            >
                              {post.published ? (
                                <EyeOff className="h-3.5 w-3.5" />
                              ) : (
                                <Eye className="h-3.5 w-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => startEdit(post)}
                              title="Edit post"
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:border-blue-300 hover:text-blue-600 dark:border-slate-700 dark:text-slate-300"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDelete(post)}
                              title="Delete post"
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:border-red-300 hover:text-red-600 dark:border-slate-700 dark:text-slate-300"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
