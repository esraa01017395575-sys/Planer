import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, ChevronLeft, ChevronRight, X, Trash2, BookOpen } from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import { useBooks, BookRecord } from '../../lib/hooks';

const BOOK_COLORS = [
  '#4e7496',
  '#b5874c',
  '#5d7b60',
  '#8c5a67',
  '#665e8a',
  '#a66e4e',
  '#4c6e70',
  '#7c6348',
];

export const LibraryBookshelfCard: React.FC = () => {
  const { language, addNotification } = useAppContext();
  const isAr = language === 'ar';
  const currentYear = new Date().getFullYear();

  const { books, addBook, updateBook, deleteBook } = useBooks();
  const [yearlyGoal] = useState(24);
  const [selectedBook, setSelectedBook] = useState<BookRecord | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newAuthor, setNewAuthor] = useState('');
  const [newTotal, setNewTotal] = useState('250');

  const readingBooks = books.filter((b) => b.status === 'reading');
  const finishedBooks = books.filter((b) => b.status === 'finished');

  const handleAddBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const total = Math.max(10, parseInt(newTotal, 10) || 250);
    const color = BOOK_COLORS[books.length % BOOK_COLORS.length];
    await addBook({
      title: newTitle.trim(),
      author: newAuthor.trim() || undefined,
      totalPages: total,
      color,
    });
    addNotification(isAr ? 'تمت إضافة الكتاب إلى المكتبة' : 'Book added to your shelf', 'success');
    setNewTitle('');
    setNewAuthor('');
    setNewTotal('250');
    setIsAdding(false);
  };

  const handleUpdatePages = async (bookId: string, nextPages: number) => {
    const target = books.find((b) => b.id === bookId);
    if (!target) return;
    const clamped = Math.max(0, Math.min(target.totalPages, nextPages));
    await updateBook(bookId, clamped);
    setSelectedBook((curr) => {
      if (!curr || curr.id !== bookId) return curr;
      return { ...curr, pagesRead: clamped, status: clamped >= curr.totalPages ? 'finished' : 'reading' };
    });
  };

  const handleDelete = async (bookId: string) => {
    await deleteBook(bookId);
    setSelectedBook(null);
    addNotification(isAr ? 'تم حذف الكتاب' : 'Book removed', 'info');
  };

  return (
    <section
      className="relative rounded-[22px] overflow-hidden border border-[#4f3422]/30 shadow-[0_6px_22px_-8px_rgba(45,28,16,0.45)] flex flex-col justify-between p-5"
      style={{ background: 'linear-gradient(180deg, #5e3b24 0%, #482b19 52%, #3a2213 100%)' }}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-baseline gap-2.5 flex-wrap">
          <h2 className="mood-serif text-xl font-medium text-[#f7efe3] leading-none">
            {isAr ? 'المكتبة' : 'Library'}
          </h2>
          <span className="text-[11.5px] text-[#e0cbb2]/85 tabular-nums">
            {finishedBooks.length} {isAr ? 'كتاب مكتمل هذا العام' : 'finished this year'}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setIsAdding(true)}
            className="w-7 h-7 rounded-full bg-[#fcfaf5]/15 hover:bg-[#fcfaf5]/25 text-[#f7efe3] flex items-center justify-center transition-colors cursor-pointer"
            title={isAr ? 'إضافة كتاب' : 'Add book'}
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Top Shelf: Currently Reading (covers standing forward) */}
      <div className="relative pb-2.5 border-b-[10px] border-[#6d462b] rounded-b-[2px] shadow-[0_4px_8px_rgba(0,0,0,0.28)]">
        <div className="flex items-end gap-4 overflow-x-auto no-scrollbar px-2 pt-2 min-h-[118px]">
          {readingBooks.length === 0 ? (
            <button
              type="button"
              onClick={() => setIsAdding(true)}
              className="w-full py-6 text-xs text-[#e0cbb2]/75 border border-dashed border-[#e0cbb2]/30 rounded-xl cursor-pointer hover:bg-white/5"
            >
              {isAr ? '+ أضف كتاباً تقرأه حالياً' : '+ Add a book you are reading'}
            </button>
          ) : (
            readingBooks.slice(0, 3).map((book) => {
              const pct = Math.round((book.pagesRead / Math.max(1, book.totalPages)) * 100);
              return (
                <button
                  key={book.id}
                  type="button"
                  onClick={() => setSelectedBook(book)}
                  className="flex items-end gap-2.5 text-start shrink-0 group cursor-pointer"
                >
                  <div
                    className="w-[68px] h-[102px] rounded-r-[4px] rounded-l-[2px] shadow-md border-l-4 border-black/25 p-2 flex flex-col justify-between transition-transform group-hover:-translate-y-1"
                    style={{ backgroundColor: book.color }}
                  >
                    <p className="text-[9.5px] font-bold text-[#fcfaf5] leading-tight line-clamp-3">
                      {book.title}
                    </p>
                    <div className="h-1 bg-black/25 rounded-full overflow-hidden">
                      <div className="h-full bg-[#f7e7c5]" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                  <div className="w-[100px] pb-1">
                    <p className="text-xs font-semibold text-[#f7efe3] line-clamp-2 leading-snug">
                      {book.title}
                    </p>
                    <p className="text-[10.5px] text-[#d6be9f] mt-1 tabular-nums">
                      {isAr
                        ? `صفحة ${book.pagesRead} من ${book.totalPages}`
                        : `Page ${book.pagesRead} of ${book.totalPages}`}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Bottom Shelf: Finished Spines + Yearly Plaque + Cat & Candle */}
      <div className="relative pt-4 pb-2.5 border-b-[10px] border-[#6d462b] rounded-b-[2px] shadow-[0_4px_8px_rgba(0,0,0,0.28)]">
        <div className="flex items-end justify-between gap-3 px-2 min-h-[104px]">
          <div className="flex items-end gap-1.5 overflow-x-auto no-scrollbar">
            {finishedBooks.slice(0, 8).map((book, idx) => (
              <button
                key={book.id}
                type="button"
                onClick={() => setSelectedBook(book)}
                title={`${book.title} (${isAr ? 'مكتمل' : 'Finished'})`}
                className="w-[24px] rounded-t-[3px] shadow-md flex items-center justify-center transition-transform hover:-translate-y-1.5 cursor-pointer shrink-0 border-r border-white/15"
                style={{
                  backgroundColor: book.color,
                  height: `${78 + (idx % 3) * 10}px`,
                }}
              >
                <span
                  className="text-[7.5px] font-semibold text-[#faf3e8]/95 truncate max-h-[72px] tracking-wide"
                  style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
                >
                  {book.title}
                </span>
              </button>
            ))}
          </div>

          <div className="flex items-end gap-3 shrink-0">
            {/* Yearly Progress Plaque */}
            <div className="w-[70px] h-[82px] bg-[#fcfaf5] rounded-[4px] border-[4px] border-[#d3bb99] shadow-md flex flex-col items-center justify-center px-1 text-center">
              <span className="mood-serif text-xl font-semibold text-[#2d261e] leading-none tabular-nums">
                {finishedBooks.length}
              </span>
              <span className="text-[8px] font-semibold text-[#7b6e5e] mt-1 tabular-nums">
                {isAr ? `من ${yearlyGoal}` : `of ${yearlyGoal} in ${currentYear}`}
              </span>
            </div>

            {/* Tiny Cat + Candle SVG Accent */}
            <svg viewBox="0 0 60 64" className="w-12 h-14 hidden sm:block shrink-0" aria-hidden="true">
              {/* Glowing candle */}
              <rect x="8" y="42" width="10" height="20" rx="2" fill="#e8ddc8" />
              <ellipse cx="13" cy="36" rx="3.2" ry="5.5" fill="#f7c95c" />
              <ellipse cx="13" cy="36" rx="7" ry="9" fill="#f7c95c" opacity="0.22" />
              {/* Black cat silhouette */}
              <ellipse cx="39" cy="49" rx="11" ry="13" fill="#1e1b18" />
              <circle cx="39" cy="30" r="8.5" fill="#1e1b18" />
              <polygon points="32,25 31,15 37,22" fill="#1e1b18" />
              <polygon points="46,25 47,15 41,22" fill="#1e1b18" />
              <circle cx="36" cy="29" r="1.4" fill="#f6d57a" />
              <circle cx="42" cy="29" r="1.4" fill="#f6d57a" />
              <path d="M49 54 Q58 46 53 36" fill="none" stroke="#1e1b18" strokeWidth="4" strokeLinecap="round" />
            </svg>
          </div>
        </div>
      </div>

      {/* Add Book Modal */}
      <AnimatePresence>
        {isAdding && (
          <div
            className="fixed inset-0 z-[100] bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setIsAdding(false)}
          >
            <motion.form
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleAddBook}
              className="w-full max-w-sm bg-[#fcfaf5] dark:bg-[#241f1a] text-[#2d261e] dark:text-[#f3ece1] rounded-[24px] p-6 border border-[#4a3d2e]/12 dark:border-[#f3ece1]/14 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="mood-serif text-xl font-medium flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[#8f6b47] dark:text-[#c89b6d]" />
                  {isAr ? 'إضافة كتاب جديد' : 'Add a book'}
                </h3>
                <button type="button" onClick={() => setIsAdding(false)} className="p-1.5 rounded-full hover:bg-[#e8e1d4] dark:hover:bg-[#352d25] cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder={isAr ? 'اسم الكتاب' : 'Book title'}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#f3ede2] dark:bg-[#1a1612] border border-[#4a3d2e]/10 dark:border-[#f3ece1]/12 text-sm text-[#2d261e] dark:text-[#f3ece1] outline-none focus:border-[#8f6b47] dark:focus:border-[#c89b6d]"
              />
              <input
                type="text"
                value={newAuthor}
                onChange={(e) => setNewAuthor(e.target.value)}
                placeholder={isAr ? 'المؤلف (اختياري)' : 'Author (optional)'}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#f3ede2] dark:bg-[#1a1612] border border-[#4a3d2e]/10 dark:border-[#f3ece1]/12 text-sm text-[#2d261e] dark:text-[#f3ece1] outline-none focus:border-[#8f6b47] dark:focus:border-[#c89b6d]"
              />
              <input
                type="number"
                min={10}
                value={newTotal}
                onChange={(e) => setNewTotal(e.target.value)}
                placeholder={isAr ? 'عدد الصفحات' : 'Total pages'}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#f3ede2] dark:bg-[#1a1612] border border-[#4a3d2e]/10 dark:border-[#f3ece1]/12 text-sm text-[#2d261e] dark:text-[#f3ece1] outline-none focus:border-[#8f6b47] dark:focus:border-[#c89b6d] tabular-nums"
              />
              <button
                type="submit"
                className="w-full py-2.5 rounded-full bg-[#8f6b47] hover:bg-[#7b5a3a] dark:bg-[#c89b6d] dark:hover:bg-[#d6ab7f] text-[#fcfaf5] dark:text-[#1c1712] text-sm font-semibold cursor-pointer transition-colors"
              >
                {isAr ? 'حفظ في المكتبة' : 'Add to shelf'}
              </button>
            </motion.form>
          </div>
        )}
      </AnimatePresence>

      {/* Book Progress Modal */}
      <AnimatePresence>
        {selectedBook && (
          <div
            className="fixed inset-0 z-[100] bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setSelectedBook(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm bg-[#fcfaf5] dark:bg-[#241f1a] text-[#2d261e] dark:text-[#f3ece1] rounded-[24px] p-6 border border-[#4a3d2e]/12 dark:border-[#f3ece1]/14 shadow-2xl space-y-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="mood-serif text-xl font-medium leading-snug">{selectedBook.title}</h3>
                  {selectedBook.author && <p className="text-xs text-[#7b6e5e] dark:text-[#b4a999] mt-0.5">{selectedBook.author}</p>}
                </div>
                <button type="button" onClick={() => setSelectedBook(null)} className="p-1.5 rounded-full hover:bg-[#e8e1d4] dark:hover:bg-[#352d25] cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-xs font-medium tabular-nums">
                  <span>{isAr ? 'التقدم' : 'Progress'}</span>
                  <span>
                    {selectedBook.pagesRead} / {selectedBook.totalPages}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={selectedBook.totalPages}
                  value={selectedBook.pagesRead}
                  onChange={(e) => handleUpdatePages(selectedBook.id, parseInt(e.target.value, 10))}
                  className="w-full accent-[#8f6b47] dark:accent-[#c89b6d] cursor-pointer"
                />
                <div className="flex items-center justify-between gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => handleUpdatePages(selectedBook.id, selectedBook.pagesRead - 10)}
                    className="flex-1 py-2 rounded-full bg-[#f0ebe1] hover:bg-[#e4dccb] dark:bg-[#352d25] dark:hover:bg-[#42382e] text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" /> -10
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUpdatePages(selectedBook.id, selectedBook.pagesRead + 10)}
                    className="flex-1 py-2 rounded-full bg-[#8f6b47] hover:bg-[#7b5a3a] dark:bg-[#c89b6d] dark:hover:bg-[#d6ab7f] text-[#fcfaf5] dark:text-[#1c1712] text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    +10 <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="pt-2 border-t border-[#4a3d2e]/10 dark:border-[#f3ece1]/12 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => handleUpdatePages(selectedBook.id, selectedBook.totalPages)}
                  className="text-xs font-semibold text-[#5d7b60] dark:text-[#8ec294] hover:underline cursor-pointer"
                >
                  {isAr ? 'تعليم كمكتمل' : 'Mark as finished'}
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(selectedBook.id)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#a54c43] dark:text-[#f08b82] hover:underline cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" /> {isAr ? 'حذف' : 'Remove'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </section>
  );
};
