import { useState, useEffect } from 'react';
import { supabase } from './supabase';
import { pushSyncedPreferences } from './preferences';
import { useAppContext } from '../context/AppContext';

const playCompleteSound = () => {
  if (typeof window !== 'undefined' && localStorage.getItem('soundMuted') === 'true') {
    return;
  }
  try {
    const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6 ascending triumphant major chord
    notes.forEach((freq, idx) => {
      const osc = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();
      
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime + idx * 0.08);
      gainNode.gain.setValueAtTime(0.03, audioCtx.currentTime + idx * 0.08);
      gainNode.gain.exponentialRampToValueAtTime(0.00001, audioCtx.currentTime + idx * 0.08 + 0.3);
      
      osc.connect(gainNode);
      gainNode.connect(audioCtx.destination);
      
      osc.start(audioCtx.currentTime + idx * 0.08);
      osc.stop(audioCtx.currentTime + idx * 0.08 + 0.35);
    });
  } catch (e) {
    console.warn("Failed to play completion sound:", e);
  }
};

export const useGetDailySchedule = (options?: { date?: string }) => {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchSchedule = async (silent = false) => {
    if (!silent && data.length === 0) setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setLoading(false);
      return;
    }

    const dateFilter = options?.date || new Date().toISOString().split('T')[0];
    
    // Fetch tasks where daily_schedule matches the filtered date
    const { data: tasks, error } = await supabase
      .from('tasks')
      .select('*')
      .eq('user_id', user.id)
      .eq('daily_schedule', dateFilter)
      .order('scheduled_time');

    if (error) {
      console.error('Error fetching schedule:', error);
    } else {
      // Map to the same structure expected by the UI (wrapping task)
      setData(tasks?.map(t => ({ task: t, id: t.id, start_time: t.scheduled_time })) || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchSchedule();
  }, [options?.date]);

  return { data, loading, isLoading: loading, refetch: fetchSchedule };
};

export const useGetHabits = () => {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchHabits = async (silent = false) => {
    try {
      if (!silent && data.length === 0) setLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setLoading(false);
        return;
      }

      const today = new Date().toISOString().split('T')[0];
      // Updated to match schema: using habit_logs join if exists, or fallback
      const { data: habits, error } = await supabase
        .from('habits')
        .select(`
          *,
          habit_logs (
            id,
            completed_at,
            xp_earned
          )
        `)
        .eq('user_id', user.id);

      if (error) {
        console.error('Error fetching habits:', error);
      } else if (habits) {
        const processed = habits.map(habit => {
          // Check if any log is from today
          const completedToday = habit.habit_logs?.some((log: any) => {
            const logDate = new Date(log.completed_at).toISOString().split('T')[0];
            return logDate === today;
          });
          
          const last7Days = Array.from({ length: 7 }, (_, i) => {
            const d = new Date();
            d.setDate(d.getDate() - (6 - i));
            const dateStr = d.toISOString().split('T')[0];
            return habit.habit_logs?.some((log: any) => {
               const logDate = new Date(log.completed_at).toISOString().split('T')[0];
               return logDate === dateStr;
            }) || false;
          });

          return {
            ...habit,
            completed_today: completedToday,
            week_logs: last7Days
          };
        });
        setData(processed);
      }
    } catch (err) {
      console.error('Unexpected error in fetchHabits:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHabits();
  }, []);

  return { data, loading, isLoading: loading, refetch: fetchHabits };
};

export const useGetTasks = () => {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchTasks = async (silent = false) => {
    try {
      if (!silent && data.length === 0) setLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setLoading(false);
        return;
      }

      // Fetch root tasks and their subtasks via join
      const { data: allTasks, error } = await supabase
        .from('tasks')
        .select(`
          *,
          subtasks (*)
        `)
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error fetching tasks:', error);
      } else if (allTasks) {
        // Map results to hierarchy expected by UI
        const tasksWithHierarchy = allTasks.map(task => ({
          ...task,
          subtasks: (task.subtasks || []).map((c: any) => ({
            ...c,
            completed: c.status === 'done' || c.is_done // Support both flags for UI compatibility
          }))
        }));
        setData(tasksWithHierarchy);
      }
    } catch (err) {
      console.error('Unexpected error in fetchTasks:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTasks();
  }, []);

  return { data, loading, isLoading: loading, refetch: fetchTasks };
};

export const useGetDailyQuote = () => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchQuote = async () => {
      try {
        setLoading(true);
        const { data: quotes, error } = await supabase
          .from('quotes')
          .select('text_en, text_ar, author')
          .limit(10); // Get a pool and pick one (simplified daily logic)

        if (!error && quotes && quotes.length > 0) {
          // Select one based on day of year
          const dayOfYear = Math.floor((new Date().getTime() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000);
          const index = dayOfYear % quotes.length;
          setData(quotes[index]);
        } else {
          // Fallback pool
          const fallbacks = [
            { text_en: "Your future is created by what you do today, not tomorrow.", text_ar: "مستقبلك يصنعه ما تفعله اليوم، ليس غدًا.", author: "Joe" },
            { text_en: "Focus on being productive instead of busy.", text_ar: "ركز على أن تكون منتجًا بدلاً من أن تكون مشغولاً.", author: "Anonym" },
            { text_en: "The secret of getting ahead is getting started.", text_ar: "سر التقدم هو البدء.", author: "Mark Twain" },
            { text_en: "Efficiency is doing things right; effectiveness is doing the right things.", text_ar: "الكفاءة هي فعل الأشياء بشكل صحيح؛ والفاعلية هي فعل الأشياء الصحيحة.", author: "Peter Drucker" },
            { text_en: "It is not daily increase, but daily decrease. Hack away at the unessential.", text_ar: "الأمر لا يتعلق بالزيادة اليومية، بل بالنقصان اليومي. تخلص من الشيء غير الضروري.", author: "Bruce Lee" },
            { text_en: "Productivity is never an accident. It is always the result of a commitment to excellence.", text_ar: "الإنتاجية ليست صدفة أبداً. إنها دائماً نتيجة التزام بالتميز.", author: "Paul J. Meyer" },
            { text_en: "Done is better than perfect.", text_ar: "الإنجاز أفضل من المثالية.", author: "Sheryl Sandberg" },
            { text_en: "Design your day, before it designs you.", text_ar: "صمم يومك، قبل أن يصممك هو.", author: "Coach" },
            { text_en: "Action is the foundational key to all success.", text_ar: "العمل هو المفتاح الأساسي لكل نجاح.", author: "Pablo Picasso" },
            { text_en: "Discipline is choosing between what you want now and what you want most.", text_ar: "الانضباط هو الاختيار بين ما تريده الآن وما تريده أكثر.", author: "Abraham Lincoln" }
          ];
          const dayOfYear = Math.floor((new Date().getTime() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000);
          setData(fallbacks[dayOfYear % fallbacks.length]);
        }
      } catch (err) {
        console.error('Error fetching quote:', err);
        setData({
          text_en: "The leading rule for the lawyer, as for the man of every calling, is diligence.",
          text_ar: "القاعدة الرائدة للمحامي، كما هو الحال بالنسبة للرجل في كل مهنة، هي الاجتهاد.",
          author: "Abraham Lincoln"
        });
      } finally {
        setLoading(false);
      }
    };
    fetchQuote();
  }, []);

  return { data, loading, isLoading: loading };
};

export const useCompleteHabit = () => {
  const completeHabit = async ({ id }: { id: string }, options?: { onSuccess?: () => void, onError?: (err: any) => void }) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('User not found');

      const { error } = await supabase.rpc('complete_habit', {
        p_habit_id: id,
        p_user_id: user.id
      });

      if (error) {
        console.warn('RPC complete_habit failed, falling back to manual update', error);
        
        const { error: logError } = await supabase.from('habit_logs').insert({
          habit_id: id,
          user_id: user.id,
          completed_at: new Date().toISOString()
        });

        if (logError) throw logError;

        // Atomic increment of streak if possible, or simple fetch and set
        const { data: habit } = await supabase.from('habits').select('current_streak').eq('id', id).single();
        if (habit) {
          await supabase.from('habits').update({
            current_streak: (habit.current_streak || 0) + 1,
            updated_at: new Date().toISOString()
          }).eq('id', id);
        }
      }

      if (options?.onSuccess) options.onSuccess();
      playCompleteSound();
    } catch (err: any) {
      console.error('Complete Habit Error:', err);
      if (options?.onError) options.onError(err);
    }
  };

  return { mutate: completeHabit };
};

export const useCreateHabit = () => {
  const [isPending, setIsPending] = useState(false);

  const createHabit = async ({ data }: { data: any }, options?: { onSuccess?: () => void, onError?: (error: any) => void }) => {
    setIsPending(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('User not found');

      // Schema fix: map custom 'name' to official 'title' and delete 'name' to avoid PGRST204 column mismatch error
      const cleanedData = { ...data };
      if (cleanedData.name && !cleanedData.title) {
        cleanedData.title = cleanedData.name;
      }
      delete cleanedData.name;

      const { error } = await supabase.from('habits').insert({
        ...cleanedData,
        user_id: user.id,
        created_at: new Date().toISOString()
      });

      if (error) throw error;
      if (options?.onSuccess) options.onSuccess();
    } catch (err: any) {
      console.error('Create Habit Error:', err);
      if (options?.onError) options.onError(err);
    } finally {
      setIsPending(false);
    }
  };

  return { mutate: createHabit, isPending };
};

export const useUpdateTask = () => {
  const [isPending, setIsPending] = useState(false);
  const updateTask = async ({ id, data }: { id: string, data: any }, options?: { onSuccess?: () => void, onError?: (error: any) => void }) => {
    setIsPending(true);
    try {
      const { subtasks, ...taskFields } = data;

      const { error } = await supabase
        .from('tasks')
        .update({
          ...taskFields,
          updated_at: new Date().toISOString()
        })
        .eq('id', id);

      if (error) throw error;

      if (data && data.status === 'done') {
        playCompleteSound();
      }

      // Handle subtasks using subtasks table
      if (subtasks && Array.isArray(subtasks)) {
        // 1. Get current subtask IDs from database to identify removals
        const { data: currentSubs } = await supabase.from('subtasks').select('id').eq('task_id', id);
        const currentIds = currentSubs?.map(s => s.id) || [];
        const incomingIds = subtasks.filter(st => st.id && st.id.length > 20).map(st => st.id);
        const idsToDelete = currentIds.filter(cid => !incomingIds.includes(cid));

        if (idsToDelete.length > 0) {
          await supabase.from('subtasks').delete().in('id', idsToDelete);
        }

        // 2. Update existing and insert new
        for (const st of subtasks) {
          const isUuid = st.id && typeof st.id === 'string' && st.id.includes('-');
          if (isUuid) { 
            await supabase.from('subtasks').update({
              is_done: st.completed || st.is_done || false,
              title: st.title
            }).eq('id', st.id);
          } else {
            // New subtask (temp ID or no ID)
            await supabase.from('subtasks').insert({
              title: st.title,
              task_id: id,
              is_done: st.completed || st.is_done || false
            });
          }
        }
      }

      if (options?.onSuccess) options.onSuccess();
    } catch (err: any) {
      console.error('Update Task Error:', err);
      if (options?.onError) options.onError(err);
    } finally {
      setIsPending(false);
    }
  };

  return { mutate: updateTask, isPending };
};

export const useDeleteTask = () => {
  const [isPending, setIsPending] = useState(false);
  const deleteTask = async ({ id }: { id: string }, options?: { onSuccess?: () => void, onError?: (error: any) => void }) => {
    setIsPending(true);
    try {
      const { error } = await supabase
        .from('tasks')
        .delete()
        .eq('id', id);

      if (error) throw error;
      if (options?.onSuccess) options.onSuccess();
    } catch (err: any) {
      console.error('Delete Task Error:', err);
      if (options?.onError) options.onError(err);
    } finally {
      setIsPending(false);
    }
  };

  return { mutate: deleteTask, isPending };
};

export const useCreateTask = () => {
  const [isPending, setIsPending] = useState(false);

  const createTask = async ({ data }: { data: any }, options?: { onSuccess?: (data?: any) => void, onError?: (error: any) => void }) => {
    setIsPending(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;
      
      if (!user) throw new Error('User not found');

      const { subtasks, ...taskFields } = data;

      const { data: newTask, error } = await supabase
        .from('tasks')
        .insert({
          ...taskFields,
          user_id: user.id,
          created_at: new Date().toISOString()
        })
        .select()
        .single();

      if (error) throw error;

      // Handle subtasks using subtasks table
      if (subtasks && subtasks.length > 0 && newTask) {
        const subtasksToInsert = subtasks.map((st: any) => ({
          task_id: newTask.id,
          title: typeof st === 'string' ? st : st.title,
          is_done: st.completed || st.is_done || false
        }));

        const { error: subError } = await supabase
          .from('subtasks')
          .insert(subtasksToInsert);
        
        if (subError) console.error('Subtasks Integration Error:', subError);
      }

      if (options?.onSuccess) options.onSuccess(newTask);
    } catch (err: any) {
      console.error('Create Task Catch Error:', err);
      if (options?.onError) options.onError(err);
    } finally {
      setIsPending(false);
    }
  };

  return { mutate: createTask, isPending };
};

export const useGetNotes = () => {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchNotes = async (silent = false) => {
    if (!silent) setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      if (!silent) setLoading(false);
      return;
    }

    const { data: notes, error } = await supabase
      .from('notes')
      .select(`
        *,
        note_sections (id, name)
      `)
      .eq('user_id', user.id)
      .order('is_pinned', { ascending: false })
      .order('updated_at', { ascending: false });

    if (!error) setData(notes);
    setLoading(false);
  };

  useEffect(() => {
    fetchNotes();
  }, []);

  return { data, loading, refetch: fetchNotes };
};

export const useCreateNote = () => {
  const [isPending, setIsPending] = useState(false);

  const createNote = async ({ data }: { data: any }, options?: { onSuccess?: () => void, onError?: (err: any) => void }) => {
    setIsPending(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('User not found');

      const { error } = await supabase.from('notes').insert({
        ...data,
        user_id: user.id,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      });

      if (error) throw error;
      if (options?.onSuccess) options.onSuccess();
    } catch (err: any) {
      if (options?.onError) options.onError(err);
    } finally {
      setIsPending(false);
    }
  };

  return { mutate: createNote, isPending };
};

export const useUpdateNote = () => {
  const [isPending, setIsPending] = useState(false);
  const updateNote = async ({ id, data }: { id: string, data: any }, options?: { onSuccess?: () => void, onError?: (err: any) => void }) => {
    setIsPending(true);
    try {
      const { error } = await supabase
        .from('notes')
        .update({
          ...data,
          updated_at: new Date().toISOString()
        })
        .eq('id', id);

      if (error) throw error;
      if (options?.onSuccess) options.onSuccess();
    } catch (err: any) {
      if (options?.onError) options.onError(err);
    } finally {
      setIsPending(false);
    }
  };

  return { mutate: updateNote, isPending };
};

export const useDeleteNote = () => {
  const [isPending, setIsPending] = useState(false);
  const deleteNote = async ({ id }: { id: string }, options?: { onSuccess?: () => void, onError?: () => void }) => {
    setIsPending(true);
    try {
      const { error } = await supabase
        .from('notes')
        .delete()
        .eq('id', id);

      if (error) throw error;
      if (options?.onSuccess) options.onSuccess();
    } catch (err) {
      if (options?.onError) options.onError();
    } finally {
      setIsPending(false);
    }
  };

  return { mutate: deleteNote, isPending };
};

export const useGetUserXP = () => {
  const [data, setData] = useState<{ current_xp: number; level: number; next_level_xp: number } | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchXP = async () => {
    try {
      setLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setLoading(false);
        return;
      }

      const { data: xpData, error } = await supabase
        .from('user_xp')
        .select('*')
        .eq('user_id', user.id)
        .single();

      if (!error) setData(xpData);
    } catch (err) {
      console.error('Error fetching XP:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchXP();
  }, []);

  return { data, loading, isLoading: loading, refetch: fetchXP };
};

export const useGetProfile = () => {
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchProfile = async () => {
    try {
      setLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setLoading(false);
        return;
      }

      // Fetch from both tables to ensure complete fallback coverage
      const { data: userRow } = await supabase
        .from('users')
        .select('*')
        .eq('id', user.id)
        .single();

      const { data: lifeRow } = await supabase
        .from('life_profiles')
        .select('*')
        .eq('user_id', user.id)
        .single();

      setData({
        id: user.id,
        email: user.email || userRow?.email || lifeRow?.email || '',
        name: userRow?.name || lifeRow?.name || 'Israa',
        avatar_url: userRow?.avatar_url || lifeRow?.avatar_url || '',
        wake_time: lifeRow?.wake_time || '07:00:00',
        sleep_time: lifeRow?.sleep_time || '23:00:00',
        energy_peak: lifeRow?.energy_peak || 'morning'
      });
    } catch (err) {
      console.error('Error fetching profile:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, []);

  return { data, loading, isLoading: loading, refetch: fetchProfile };
};

export const useCompleteTask = () => {
  const completeTask = async ({ id }: { id: string }, options?: { onSuccess?: () => void, onError?: (err: any) => void }) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('User not found');

      const { error } = await supabase.rpc('complete_task', {
        p_task_id: id,
        p_user_id: user.id
      });

      if (error) {
        // Fallback
        console.warn('RPC complete_task failed, falling back to manual update', error);
        const { error: updateError } = await supabase
          .from('tasks')
          .update({ status: 'done', updated_at: new Date().toISOString() })
          .eq('id', id);
        
        if (updateError) throw updateError;
      }

      if (options?.onSuccess) options.onSuccess();
    } catch (err: any) {
      console.error('Complete Task Error:', err);
      if (options?.onError) options.onError(err);
    }
  };

  return { mutate: completeTask };
};

export const useRecordPomodoroSession = () => {
  const [isPending, setIsPending] = useState(false);

  const recordPomodoro = async (data: { task_id?: string; duration_minutes: number }, options?: { onSuccess?: () => void, onError?: (err: any) => void }) => {
    setIsPending(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setIsPending(false);
        return;
      }
      
      const { error } = await supabase.from('pomodoro_sessions').insert({
        user_id: user.id,
        task_id: data.task_id || null,
        duration_minutes: data.duration_minutes,
        completed_at: new Date().toISOString()
      });

      if (error) throw error;
      if (options?.onSuccess) options.onSuccess();
    } catch (err: any) {
      console.error('Pomodoro Insert Error:', err);
      if (options?.onError) options.onError(err);
    } finally {
      setIsPending(false);
    }
  };

  return { mutate: recordPomodoro, isPending };
};

export const useDeleteHabit = () => {
  const [isPending, setIsPending] = useState(false);
  const deleteHabit = async ({ id }: { id: string }, options?: { onSuccess?: () => void, onError?: (error: any) => void }) => {
    setIsPending(true);
    try {
      const { error } = await supabase.from('habits').delete().eq('id', id);
      if (error) throw error;
      if (options?.onSuccess) options.onSuccess();
    } catch (err: any) {
      console.error('Delete Habit Error:', err);
      if (options?.onError) options.onError(err);
    } finally {
      setIsPending(false);
    }
  };
  return { mutate: deleteHabit, isPending };
};

export const useUpdateHabit = () => {
  const [isPending, setIsPending] = useState(false);
  const updateHabit = async ({ id, data }: { id: string, data: any }, options?: { onSuccess?: () => void, onError?: (error: any) => void }) => {
    setIsPending(true);
    try {
      // Schema fix: map custom 'name' to official 'title' and delete 'name' to avoid PGRST204 column mismatch error
      const cleanedData = { ...data };
      if (cleanedData.name && !cleanedData.title) {
        cleanedData.title = cleanedData.name;
      }
      delete cleanedData.name;

      const { error } = await supabase.from('habits').update(cleanedData).eq('id', id);
      if (error) throw error;
      if (options?.onSuccess) options.onSuccess();
    } catch (err: any) {
      console.error('Update Habit Error:', err);
      if (options?.onError) options.onError(err);
    } finally {
      setIsPending(false);
    }
  };
  return { mutate: updateHabit, isPending };
};

export const useGetGoals = () => {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchGoals = async (silent = false) => {
    try {
      if (!silent && data.length === 0) setLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setLoading(false);
        return;
      }

      const { data: goals, error } = await supabase
        .from('goals')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error fetching goals:', error);
      } else {
        const mappedGoals = (goals || []).map(g => ({
          ...g,
          category: g.category || g.metadata?.category || 'personal'
        }));
        setData(mappedGoals);
      }
    } catch (err) {
      console.error('Unexpected error in fetchGoals:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGoals();
  }, []);

  return { data, loading, isLoading: loading, refetch: fetchGoals };
};

export const useCreateGoal = () => {
  const [isPending, setIsPending] = useState(false);

  const createGoal = async ({ data }: { data: any }, options?: { onSuccess?: (data: any) => void, onError?: (error: any) => void }) => {
    setIsPending(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('User not found');

      let { data: insertedData, error } = await supabase.from('goals').insert({
        ...data,
        user_id: user.id,
        created_at: new Date().toISOString()
      }).select().single();

      if (error && (error.code === '42703' || error.message?.toLowerCase().includes('category'))) {
        console.warn('Category column missing from goals table, retrying without category...');
        const { category, ...restData } = data;
        const retry = await supabase.from('goals').insert({
          ...restData,
          metadata: { ...(restData.metadata || {}), category },
          user_id: user.id,
          created_at: new Date().toISOString()
        }).select().single();
        insertedData = retry.data;
        error = retry.error;
      }

      if (error) throw error;
      if (options?.onSuccess && typeof options.onSuccess === 'function') {
        (options.onSuccess as any)({
          ...insertedData,
          category: insertedData?.category || insertedData?.metadata?.category || data.category || 'personal'
        });
      }
    } catch (err: any) {
      console.error('Create Goal Error:', err);
      if (options?.onError) options.onError(err);
    } finally {
      setIsPending(false);
    }
  };

  return { mutate: createGoal, isPending };
};

export const useGetPlanMilestones = (planId: string) => {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchMilestones = async (silent = false) => {
    if (!planId) return;
    if (!silent && data.length === 0) setLoading(true);
    const { data: milestones, error } = await supabase
      .from('milestones')
      .select('*')
      .eq('goal_id', planId)
      .order('order_index', { ascending: true });

    if (!error) setData(milestones || []);
    setLoading(false);
  };

  useEffect(() => {
    fetchMilestones();
  }, [planId]);

  return { data, loading, refetch: fetchMilestones };
};

export const useCreateMilestone = () => {
  const [isPending, setIsPending] = useState(false);
  const createMilestone = async (data: any) => {
    setIsPending(true);
    try {
      // Map properties if any mismatch happens
      const cleanedData = { ...data };
      if (cleanedData.plan_id && !cleanedData.goal_id) {
        cleanedData.goal_id = cleanedData.plan_id;
        delete cleanedData.plan_id;
      }
      if (cleanedData.description && !cleanedData.discription) {
        cleanedData.discription = cleanedData.description;
        delete cleanedData.description;
      }
      const { error } = await supabase.from('milestones').insert(cleanedData);
      if (error) throw error;
    } finally {
      setIsPending(false);
    }
  };
  return { mutateAsync: createMilestone, isPending };
};

export const useUpdateGoal = () => {
  const [isPending, setIsPending] = useState(false);
  const updateGoal = async ({ id, data }: { id: string, data: any }, options?: { onSuccess?: () => void, onError?: (error: any) => void }) => {
    setIsPending(true);
    try {
      let { error } = await supabase
        .from('goals')
        .update({
          ...data,
          updated_at: new Date().toISOString()
        })
        .eq('id', id);

      if (error && (error.code === '42703' || error.message?.toLowerCase().includes('category'))) {
        console.warn('Category column missing from goals table, retrying without category...');
        const { category, ...restData } = data;
        const retry = await supabase
          .from('goals')
          .update({
            ...restData,
            metadata: { ...(restData.metadata || {}), category },
            updated_at: new Date().toISOString()
          })
          .eq('id', id);
        error = retry.error;
      }

      if (error) throw error;
      if (options?.onSuccess) options.onSuccess();
    } catch (err: any) {
      console.error('Update Goal Error:', err);
      if (options?.onError) options.onError(err);
    } finally {
      setIsPending(false);
    }
  };

  return { mutate: updateGoal, isPending };
};

export const useDeleteGoal = () => {
  const [isPending, setIsPending] = useState(false);
  const deleteGoal = async ({ id }: { id: string }, options?: { onSuccess?: () => void, onError?: (error: any) => void }) => {
    setIsPending(true);
    try {
      // 1. Find all tasks linked to this goal/plan
      const { data: linkedTasks } = await supabase.from('tasks').select('id').eq('goal_id', id);
      const taskIds = linkedTasks?.map(t => t.id) || [];
      
      if (taskIds.length > 0) {
        // Delete daily_schedule entries linked to these tasks
        await supabase.from('daily_schedule').delete().in('task_id', taskIds);
        // Delete subtasks linked to these tasks
        await supabase.from('subtasks').delete().in('task_id', taskIds);
        // Delete task_attachments linked to these tasks
        await supabase.from('task_attachments').delete().in('task_id', taskIds);
        // Delete tasks
        await supabase.from('tasks').delete().eq('goal_id', id);
      }

      // 2. Delete milestones of this goal
      await supabase.from('milestones').delete().eq('goal_id', id);

      // 3. Delete the goal/plan itself
      const { error } = await supabase
        .from('goals')
        .delete()
        .eq('id', id);

      if (error) throw error;
      if (options?.onSuccess) options.onSuccess();
    } catch (err: any) {
      console.error('Delete Goal Error:', err);
      if (options?.onError) options.onError(err);
    } finally {
      setIsPending(false);
    }
  };
  return { mutate: deleteGoal, isPending };
};

export const useGetNoteSections = () => {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchSections = async () => {
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data: sections, error } = await supabase
      .from('note_sections')
      .select('*')
      .eq('user_id', user.id)
      .order('name');

    if (!error) setData(sections || []);
    setLoading(false);
  };

  useEffect(() => {
    fetchSections();
  }, []);

  return { data, loading, refetch: fetchSections };
};

export const useCreateNoteSection = () => {
  const [isPending, setIsPending] = useState(false);

  const createSection = async ({ name }: { name: string }, options?: { onSuccess?: () => void, onError?: (err: any) => void }) => {
    setIsPending(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('User not found');

      const { error } = await supabase.from('note_sections').insert({
        name,
        user_id: user.id
      });

      if (error) throw error;
      if (options?.onSuccess) options.onSuccess();
    } catch (err: any) {
      if (options?.onError) options.onError(err);
    } finally {
      setIsPending(false);
    }
  };

  return { mutate: createSection, isPending };
};

export const useGetFavorites = () => {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchFavorites = async () => {
    try {
      setLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setLoading(false);
        return;
      }

      const { data: favorites, error } = await supabase
        .from('favorites')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error fetching favorites:', error);
      } else {
        setData(favorites || []);
      }
    } catch (err) {
      console.error('Unexpected error in fetchFavorites:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFavorites();
  }, []);

  return { data, loading, isLoading: loading, refetch: fetchFavorites };
};

export const useToggleFavorite = () => {
  const [isPending, setIsPending] = useState(false);

  const toggleFavorite = async (item: any, customContent?: string) => {
    setIsPending(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;
      if (!user) throw new Error('يرجى تسجيل الدخول أولاً');

      const sourceId = item.item_id || item.id;
      if (!sourceId) throw new Error('Source ID is required');

      // Check if it's already favorited by checking source_id
      const { data: existing, error: fetchError } = await supabase
        .from('favorites')
        .select('id, content')
        .eq('user_id', user.id)
        .eq('source_id', sourceId)
        .maybeSingle();

      if (fetchError) throw fetchError;

      if (existing) {
        if (customContent !== undefined) {
          // Only update if content actually changed
          if (existing.content === customContent) return { added: true, record: existing };
          
          const { error: updateError } = await supabase
            .from('favorites')
            .update({ content: customContent })
            .eq('id', existing.id);
          if (updateError) throw updateError;
          return { added: true, record: { ...existing, content: customContent }, updated: true };
        } else {
          const { error: deleteError } = await supabase
            .from('favorites')
            .delete()
            .eq('id', existing.id);
          if (deleteError) throw deleteError;
          return { added: false };
        }
      } else {
        // If we're trying to add a reflection but the content is empty, maybe don't add it as a favorite yet?
        // Actually, let's just add it.
        const { data: newFav, error: insertError } = await supabase.from('favorites').insert({
          user_id: user.id,
          source_type: item.type || 'manual',
          source_id: sourceId,
          title: item.title || 'Untitled',
          content: customContent || item.content || item.description || '',
          metadata: item.metadata || {},
          created_at: new Date().toISOString()
        }).select().single();
        if (insertError) throw insertError;
        return { added: true, record: newFav };
      }
    } catch (err: any) {
      console.error('Toggle Favorite Error Detail:', err);
      throw err;
    } finally {
      setIsPending(false);
    }
  };

  return { toggleFavorite, isPending };
};

export const useDeleteFavorite = () => {
  const [isPending, setIsPending] = useState(false);
  const deleteFavorite = async (id: string) => {
    setIsPending(true);
    try {
      const { error } = await supabase.from('favorites').delete().eq('id', id);
      if (error) throw error;
    } finally {
      setIsPending(false);
    }
  };
  return { mutate: deleteFavorite, isPending };
};

export const useUpdateFavorite = () => {
  const [isPending, setIsPending] = useState(false);
  const updateFavorite = async (id: string, data: any) => {
    setIsPending(true);
    try {
      const { error } = await supabase.from('favorites').update(data).eq('id', id);
      if (error) throw error;
    } finally {
      setIsPending(false);
    }
  };
  return { mutate: updateFavorite, isPending };
};

export const useGetChatSessions = () => {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchSessions = async () => {
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: rows, error } = await supabase
        .from('chat_messages')
        .select('*')
        .eq('user_id', user.id)
        .eq('role', 'assistant')
        .eq('provider', 'ai_coach');

      if (!error && rows) {
        const sessions = rows.map((row) => {
          let parsedContent = { title: 'New Chat', messages: [] };
          try {
            parsedContent = JSON.parse(row.content);
          } catch (e) {
            parsedContent = { title: row.provider || 'Chat', messages: [] };
          }
          return {
            id: row.id,
            title: parsedContent.title || 'Chat',
            updated_at: row.created_at,
            created_at: row.created_at,
            messages: parsedContent.messages || []
          };
        });
        
        sessions.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        setData(sessions);
      } else {
        const local = localStorage.getItem('ai_chat_sessions');
        if (local) setData(JSON.parse(local));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSessions();
  }, []);

  return { data, loading, refetch: fetchSessions };
};

export const useCreateChatSession = () => {
  const [isPending, setIsPending] = useState(false);
  const createSession = async ({ title }: { title: string }, options?: { onSuccess?: (data: any) => void }) => {
    setIsPending(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setIsPending(false);
        return;
      }

      const initialPayload = {
        title: title,
        messages: []
      };

      const { data, error } = await supabase
        .from('chat_messages')
        .insert({
          user_id: user.id,
          role: 'assistant',
          content: JSON.stringify(initialPayload),
          provider: 'ai_coach',
          created_at: new Date().toISOString()
        })
        .select()
        .single();

      if (!error && data) {
        const newSession = {
          id: data.id,
          title: title,
          created_at: data.created_at,
          updated_at: data.created_at,
          messages: []
        };
        if (options?.onSuccess) options.onSuccess(newSession);
      } else {
        console.error("Error inserting chat session into Supabase:", error);
        const tempId = 'temp_' + Date.now();
        const fallbackSession = { id: tempId, title, created_at: new Date().toISOString(), messages: [] };
        
        const local = localStorage.getItem('ai_chat_sessions');
        const list = local ? JSON.parse(local) : [];
        list.push(fallbackSession);
        localStorage.setItem('ai_chat_sessions', JSON.stringify(list));

        if (options?.onSuccess) options.onSuccess(fallbackSession);
      }
    } catch (e) {
      console.error("Exception in createSession:", e);
      const tempId = 'temp_' + Date.now();
      const fallbackSession = { id: tempId, title, created_at: new Date().toISOString(), messages: [] };
      if (options?.onSuccess) options.onSuccess(fallbackSession);
    } finally {
      setIsPending(false);
    }
  };
  return { mutate: createSession, isPending };
};

export const useUpdateChatSession = () => {
  const updateSession = async (id: string, title: string) => {
    try {
      if (id.startsWith('temp_')) {
        const local = localStorage.getItem('ai_chat_sessions');
        if (local) {
          const list = JSON.parse(local);
          const item = list.find((x: any) => x.id === id);
          if (item) {
            item.title = title;
            localStorage.setItem('ai_chat_sessions', JSON.stringify(list));
          }
        }
        return;
      }

      const { data: row, error } = await supabase
        .from('chat_messages')
        .select('content')
        .eq('id', id)
        .single();

      if (!error && row) {
        let parsed = { title, messages: [] };
        try {
          parsed = JSON.parse(row.content);
          parsed.title = title;
        } catch (e) {
          parsed = { title, messages: [] };
        }

        await supabase
          .from('chat_messages')
          .update({
            content: JSON.stringify(parsed)
          })
          .eq('id', id);
      }
    } catch (e) {
      console.error(e);
    }
  };
  return { mutate: updateSession };
};

export const useDeleteChatSession = () => {
  const deleteSession = async (id: string) => {
    try {
      if (id.startsWith('temp_')) {
        const local = localStorage.getItem('ai_chat_sessions');
        if (local) {
          const list = JSON.parse(local);
          const filtered = list.filter((x: any) => x.id !== id);
          localStorage.setItem('ai_chat_sessions', JSON.stringify(filtered));
        }
        return;
      }

      await supabase.from('chat_messages').delete().eq('id', id);
    } catch (e) {
      console.error(e);
    }
  };
  return { mutate: deleteSession };
};

export const useGetChatMessages = (sessionId: string | null) => {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchMessages = async () => {
    if (!sessionId) {
      setData([]);
      return;
    }
    setLoading(true);
    try {
      if (sessionId.startsWith('temp_')) {
        const local = localStorage.getItem('ai_chat_sessions');
        if (local) {
          const list = JSON.parse(local);
          const s = list.find((item: any) => item.id === sessionId);
          if (s) {
            setData(s.messages || []);
            setLoading(false);
            return;
          }
        }
        setData([]);
        setLoading(false);
        return;
      }

      const { data: row, error } = await supabase
        .from('chat_messages')
        .select('content')
        .eq('id', sessionId)
        .single();

      if (!error && row) {
        try {
          const parsed = JSON.parse(row.content);
          setData(parsed.messages || []);
        } catch (e) {
          setData([]);
        }
      } else {
        setData([]);
      }
    } catch (err) {
      console.error(err);
      setData([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMessages();
  }, [sessionId]);

  return { data, loading, refetch: fetchMessages };
};

const saveQueues: { [sessionId: string]: Promise<any> } = {};

export const useSaveChatMessage = () => {
  const saveMessage = async (sessionId: string, role: 'user' | 'model', content: string) => {
    if (!saveQueues[sessionId]) {
      saveQueues[sessionId] = Promise.resolve();
    }

    const nextPromise = saveQueues[sessionId].then(async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        if (sessionId.startsWith('temp_')) {
          const local = localStorage.getItem('ai_chat_sessions');
          if (local) {
            const list = JSON.parse(local);
            const sIdx = list.findIndex((item: any) => item.id === sessionId);
            if (sIdx !== -1) {
              if (!list[sIdx].messages) list[sIdx].messages = [];
              list[sIdx].messages.push({ role, content, created_at: new Date().toISOString() });
              localStorage.setItem('ai_chat_sessions', JSON.stringify(list));
            }
          }
          return;
        }

        const { data: row, error: fetchErr } = await supabase
          .from('chat_messages')
          .select('content, provider')
          .eq('id', sessionId)
          .single();

        if (!fetchErr && row) {
          let parsed = { title: 'Chat', messages: [] as any[] };
          try {
            parsed = JSON.parse(row.content);
          } catch (e) {
            parsed = { title: row.provider || 'Chat', messages: [] };
          }

          if (!parsed.messages) parsed.messages = [];
          
          parsed.messages.push({
            role,
            content,
            created_at: new Date().toISOString()
          });

          await supabase
            .from('chat_messages')
            .update({
              content: JSON.stringify(parsed)
            })
            .eq('id', sessionId);
        }
      } catch (e) {
        console.error("Exception in useSaveChatMessage:", e);
      }
    });

    saveQueues[sessionId] = nextPromise;
    return nextPromise;
  };
  return { mutate: saveMessage };
};

const readLocalNotifications = (): any[] => {
  try {
    const raw = localStorage.getItem('local_notifications');
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const useGetNotifications = () => {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchNotifications = async () => {
    try {
      const localItems = readLocalNotifications();
      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;
      if (!user) {
        setData(localItems);
        setLoading(false);
        return;
      }

      const { data: notifications, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) {
        console.warn('Error fetching notifications from Supabase:', error.message);
        setData(localItems);
      } else {
        const mapped = (notifications || []).map((n: any) => ({
          ...n,
          message: n.message || n.body || '',
        }));
        const combined = [...mapped, ...localItems].sort(
          (a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime(),
        );
        setData(combined);
      }
    } catch (err) {
      console.warn('Unexpected error fetching notifications:', err);
      setData(readLocalNotifications());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
    const onUpdated = () => fetchNotifications();
    window.addEventListener('notifications:updated', onUpdated);

    const interval = setInterval(fetchNotifications, 30_000);

    const { data: authSub } = supabase.auth.onAuthStateChange(() => {
      fetchNotifications();
    });

    const channel = supabase
      .channel('notifications-live')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'notifications' },
        () => fetchNotifications(),
      )
      .subscribe();

    return () => {
      window.removeEventListener('notifications:updated', onUpdated);
      clearInterval(interval);
      authSub?.subscription?.unsubscribe();
      supabase.removeChannel(channel);
    };
  }, []);

  return { data, loading, refetch: fetchNotifications };
};

export const useMarkNotificationRead = () => {
  const markRead = async (id: string) => {
    if (String(id).startsWith('local_')) {
      try {
        const updated = readLocalNotifications().map((n) =>
          n.id === id ? { ...n, is_read: true } : n,
        );
        localStorage.setItem('local_notifications', JSON.stringify(updated));
        window.dispatchEvent(new CustomEvent('notifications:updated'));
      } catch {}
      return;
    }
    const { error } = await supabase.from('notifications').update({ is_read: true }).eq('id', id);
    if (error) console.warn('Failed to mark notification read:', error.message);
    window.dispatchEvent(new CustomEvent('notifications:updated'));
  };
  return { mutate: markRead };
};

export const useDeleteNotification = () => {
  const deleteNotif = async (id: string) => {
    if (String(id).startsWith('local_')) {
      try {
        const updated = readLocalNotifications().filter((n) => n.id !== id);
        localStorage.setItem('local_notifications', JSON.stringify(updated));
        window.dispatchEvent(new CustomEvent('notifications:updated'));
      } catch {}
      return;
    }
    const { error } = await supabase.from('notifications').delete().eq('id', id);
    if (error) console.warn('Failed to delete notification:', error.message);
    window.dispatchEvent(new CustomEvent('notifications:updated'));
  };
  return { mutate: deleteNotif };
};

export const useGetHabitLogs = (habitId: string) => {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchLogs = async () => {
      const { data: logs } = await supabase
        .from('habit_logs')
        .select('*')
        .eq('habit_id', habitId)
        .order('completed_at', { ascending: false });
      
      setData(logs || []);
      setLoading(false);
    };
    fetchLogs();
  }, [habitId]);

  return { data, loading };
};

export interface DailyTrackerData {
  date: string;
  water_glasses: number;
  water_goal: number;
  mood: string | null;
  energy: number;
  sleep_hours: number;
}

const readLocalDailyTracker = (dateKey: string): DailyTrackerData => {
  let water = 0;
  let waterGoal = 8;
  let mood: string | null = null;
  let energy = 0;
  let sleep = 8;
  try {
    const w = localStorage.getItem(`mood_water_${dateKey}`);
    if (w !== null) water = Math.max(0, parseInt(w, 10) || 0);
    const wg = localStorage.getItem('mood_water_goal');
    if (wg !== null) waterGoal = Math.max(1, Math.min(20, parseInt(wg, 10) || 8));
    const sl = localStorage.getItem(`mood_sleep_${dateKey}`);
    if (sl !== null) {
      const parsed = parseFloat(sl);
      if (!Number.isNaN(parsed)) sleep = Math.max(4, Math.min(12, parsed));
    }
    const ch = localStorage.getItem(`mood_checkin_${dateKey}`);
    if (ch) {
      const parsed = JSON.parse(ch);
      if (parsed?.mood) mood = String(parsed.mood);
      if (typeof parsed?.energy === 'number') energy = Math.max(0, Math.min(5, parsed.energy));
    }
  } catch {}
  return {
    date: dateKey,
    water_glasses: water,
    water_goal: waterGoal,
    mood,
    energy,
    sleep_hours: sleep,
  };
};

const writeLocalDailyTracker = (data: DailyTrackerData) => {
  try {
    localStorage.setItem(`mood_water_${data.date}`, String(data.water_glasses));
    localStorage.setItem('mood_water_goal', String(data.water_goal));
    pushSyncedPreferences({ mood_water_goal: data.water_goal });
    localStorage.setItem(`mood_sleep_${data.date}`, String(data.sleep_hours));
    localStorage.setItem(`mood_checkin_${data.date}`, JSON.stringify({ mood: data.mood || '', energy: data.energy }));
  } catch {}
};

export const useDailyTracker = (dateKey: string) => {
  const [tracker, setTracker] = useState<DailyTrackerData>(() => readLocalDailyTracker(dateKey));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const localInitial = readLocalDailyTracker(dateKey);
    setTracker(localInitial);

    const fetchTracker = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const user = session?.user;
        if (!user || !active) {
          if (active) setLoading(false);
          return;
        }
        const { data, error } = await supabase
          .from('daily_trackers')
          .select('*')
          .eq('user_id', user.id)
          .eq('date', dateKey)
          .maybeSingle();

        if (!error && data && active) {
          const merged: DailyTrackerData = {
            date: dateKey,
            water_glasses: typeof data.water_glasses === 'number' ? data.water_glasses : localInitial.water_glasses,
            water_goal: typeof data.water_goal === 'number' && data.water_goal > 0 ? data.water_goal : localInitial.water_goal,
            mood: data.mood ?? localInitial.mood,
            energy: typeof data.energy === 'number' ? data.energy : localInitial.energy,
            sleep_hours: typeof data.sleep_hours === 'number' ? Number(data.sleep_hours) : localInitial.sleep_hours,
          };
          setTracker(merged);
          writeLocalDailyTracker(merged);
        }
      } catch (err) {
        console.warn('Error fetching daily_trackers:', err);
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchTracker();

    const handleSync = (e: Event) => {
      const custom = e as CustomEvent<{ dateKey: string; data: DailyTrackerData }>;
      if (custom.detail?.dateKey === dateKey && custom.detail?.data) {
        setTracker(custom.detail.data);
      }
    };
    window.addEventListener('daily_tracker:updated', handleSync);
    return () => {
      active = false;
      window.removeEventListener('daily_tracker:updated', handleSync);
    };
  }, [dateKey]);

  const updateTracker = async (patch: Partial<Omit<DailyTrackerData, 'date'>>) => {
    const next: DailyTrackerData = {
      ...readLocalDailyTracker(dateKey),
      ...patch,
      date: dateKey,
    };
    setTracker(next);
    writeLocalDailyTracker(next);
    window.dispatchEvent(new CustomEvent('daily_tracker:updated', { detail: { dateKey, data: next } }));

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;
      if (!user) return;

      const { error } = await supabase.from('daily_trackers').upsert(
        {
          user_id: user.id,
          date: dateKey,
          water_glasses: next.water_glasses,
          water_goal: next.water_goal,
          mood: next.mood || null,
          energy: next.energy,
          sleep_hours: next.sleep_hours,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id,date' },
      );
      if (error) {
        console.warn('Failed to sync daily_trackers to Supabase:', error.message);
      }
    } catch (err) {
      console.warn('Exception syncing daily_trackers:', err);
    }
  };

  return { tracker, loading, updateTracker };
};

export interface BookRecord {
  id: string;
  title: string;
  author?: string;
  pagesRead: number;
  totalPages: number;
  color: string;
  status: 'reading' | 'finished';
  finishedAt?: string | null;
}

const mapDbBook = (b: any): BookRecord => ({
  id: String(b.id),
  title: String(b.title || 'Book'),
  author: b.author || undefined,
  pagesRead: Number(b.pages_read ?? b.pagesRead ?? 0),
  totalPages: Math.max(1, Number(b.total_pages ?? b.totalPages ?? 250)),
  color: String(b.color || '#4e7496'),
  status: b.status === 'finished' ? 'finished' : 'reading',
  finishedAt: b.finished_at || null,
});

const readLocalBooks = (): BookRecord[] => {
  try {
    const saved = localStorage.getItem('mood_library_books');
    if (!saved) return [];
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) ? parsed.map(mapDbBook) : [];
  } catch {
    return [];
  }
};

const writeLocalBooks = (books: BookRecord[]) => {
  try {
    localStorage.setItem('mood_library_books', JSON.stringify(books));
  } catch {}
};

export const useBooks = () => {
  const [books, setBooks] = useState<BookRecord[]>(() => readLocalBooks());
  const [loading, setLoading] = useState(true);

  const fetchBooks = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;
      if (!user) {
        setLoading(false);
        return;
      }

      const { data, error } = await supabase
        .from('books')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (!error && Array.isArray(data)) {
        const mapped = data.map(mapDbBook);
        setBooks(mapped);
        writeLocalBooks(mapped);
      } else if (error) {
        console.warn('Error fetching books from Supabase:', error.message);
      }
    } catch (err) {
      console.warn('Exception fetching books:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBooks();
    const onUpdated = () => setBooks(readLocalBooks());
    window.addEventListener('books:updated', onUpdated);
    return () => window.removeEventListener('books:updated', onUpdated);
  }, []);

  const addBook = async (input: { title: string; author?: string; totalPages: number; color: string }) => {
    const tempId = `temp_${Date.now()}`;
    const optimistic: BookRecord = {
      id: tempId,
      title: input.title,
      author: input.author,
      pagesRead: 0,
      totalPages: Math.max(1, input.totalPages),
      color: input.color,
      status: 'reading',
      finishedAt: null,
    };
    const nextList = [optimistic, ...books];
    setBooks(nextList);
    writeLocalBooks(nextList);
    window.dispatchEvent(new CustomEvent('books:updated'));

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;
      if (!user) return optimistic;

      const { data, error } = await supabase
        .from('books')
        .insert({
          user_id: user.id,
          title: input.title,
          author: input.author || null,
          pages_read: 0,
          total_pages: Math.max(1, input.totalPages),
          status: 'reading',
          color: input.color,
          finished_at: null,
          updated_at: new Date().toISOString(),
        })
        .select()
        .single();

      if (!error && data) {
        const savedBook = mapDbBook(data);
        setBooks((prev) => {
          const synced = prev.map((b) => (b.id === tempId ? savedBook : b));
          writeLocalBooks(synced);
          return synced;
        });
        window.dispatchEvent(new CustomEvent('books:updated'));
        return savedBook;
      }
      if (error) console.warn('Failed to insert book in Supabase:', error.message);
    } catch (err) {
      console.warn('Exception inserting book:', err);
    }
    return optimistic;
  };

  const updateBook = async (bookId: string, pagesRead: number) => {
    let targetBook: BookRecord | undefined;
    setBooks((prev) => {
      const updated = prev.map((b) => {
        if (b.id !== bookId) return b;
        const clamped = Math.max(0, Math.min(b.totalPages, pagesRead));
        const isFinished = clamped >= b.totalPages;
        targetBook = {
          ...b,
          pagesRead: clamped,
          status: isFinished ? 'finished' : 'reading',
          finishedAt: isFinished ? (b.finishedAt || new Date().toISOString()) : null,
        };
        return targetBook;
      });
      writeLocalBooks(updated);
      return updated;
    });
    window.dispatchEvent(new CustomEvent('books:updated'));

    if (!targetBook || String(bookId).startsWith('temp_')) return;
    try {
      const { error } = await supabase
        .from('books')
        .update({
          pages_read: targetBook.pagesRead,
          status: targetBook.status,
          finished_at: targetBook.finishedAt,
          updated_at: new Date().toISOString(),
        })
        .eq('id', bookId);
      if (error) console.warn('Failed to update book in Supabase:', error.message);
    } catch (err) {
      console.warn('Exception updating book:', err);
    }
  };

  const deleteBook = async (bookId: string) => {
    setBooks((prev) => {
      const filtered = prev.filter((b) => b.id !== bookId);
      writeLocalBooks(filtered);
      return filtered;
    });
    window.dispatchEvent(new CustomEvent('books:updated'));

    if (String(bookId).startsWith('temp_')) return;
    try {
      const { error } = await supabase.from('books').delete().eq('id', bookId);
      if (error) console.warn('Failed to delete book in Supabase:', error.message);
    } catch (err) {
      console.warn('Exception deleting book:', err);
    }
  };

  return { books, loading, addBook, updateBook, deleteBook, refetch: fetchBooks };
};

export interface CalendarEventRecord {
  id: string;
  title: string;
  date: string;
  startHour: number;
  durationHours: number;
  color: string;
  allDay?: boolean;
  isTask?: boolean;
}

const mapDbEvent = (e: any): CalendarEventRecord => ({
  id: String(e.id),
  title: String(e.title || ''),
  date: String(e.date || '').slice(0, 10),
  startHour: Number(e.start_hour ?? e.startHour ?? 10),
  durationHours: Number(e.duration_hours ?? e.durationHours ?? 1),
  color: String(e.color || '#8e6b4f'),
  allDay: Boolean(e.all_day ?? e.allDay ?? false),
});

const readLocalEvents = (): CalendarEventRecord[] => {
  try {
    const saved = localStorage.getItem('mood_calendar_events');
    if (!saved) return [];
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) ? parsed.map(mapDbEvent) : [];
  } catch {
    return [];
  }
};

const writeLocalEvents = (events: CalendarEventRecord[]) => {
  try {
    localStorage.setItem('mood_calendar_events', JSON.stringify(events));
  } catch {}
};

export const useCalendarEvents = () => {
  const [events, setEvents] = useState<CalendarEventRecord[]>(() => readLocalEvents());
  const [loading, setLoading] = useState(true);

  const fetchEvents = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;
      if (!user) {
        setLoading(false);
        return;
      }

      const { data, error } = await supabase
        .from('calendar_events')
        .select('*')
        .eq('user_id', user.id)
        .order('date', { ascending: true })
        .order('start_hour', { ascending: true });

      if (!error && Array.isArray(data)) {
        const mapped = data.map(mapDbEvent);
        setEvents(mapped);
        writeLocalEvents(mapped);
      } else if (error) {
        console.warn('Error fetching calendar_events:', error.message);
      }
    } catch (err) {
      console.warn('Exception fetching calendar_events:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEvents();
  }, []);

  const createEvent = async (input: Omit<CalendarEventRecord, 'id' | 'isTask'>) => {
    const tempId = `temp_ev_${Date.now()}`;
    const optimistic: CalendarEventRecord = { ...input, id: tempId };
    setEvents((prev) => {
      const next = [...prev, optimistic];
      writeLocalEvents(next);
      return next;
    });

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;
      if (!user) return optimistic;

      const { data, error } = await supabase
        .from('calendar_events')
        .insert({
          user_id: user.id,
          title: input.title,
          date: input.date,
          start_hour: input.startHour,
          duration_hours: input.durationHours,
          color: input.color,
          all_day: Boolean(input.allDay),
          updated_at: new Date().toISOString(),
        })
        .select()
        .single();

      if (!error && data) {
        const saved = mapDbEvent(data);
        setEvents((prev) => {
          const synced = prev.map((ev) => (ev.id === tempId ? saved : ev));
          writeLocalEvents(synced);
          return synced;
        });
        return saved;
      }
      if (error) console.warn('Failed to create calendar_event:', error.message);
    } catch (err) {
      console.warn('Exception creating calendar_event:', err);
    }
    return optimistic;
  };

  const updateEvent = async (id: string, patch: Partial<Omit<CalendarEventRecord, 'id' | 'isTask'>>) => {
    let nextObj: CalendarEventRecord | undefined;
    setEvents((prev) => {
      const next = prev.map((ev) => {
        if (ev.id !== id) return ev;
        nextObj = { ...ev, ...patch };
        return nextObj;
      });
      writeLocalEvents(next);
      return next;
    });

    if (!nextObj || String(id).startsWith('temp_')) return;
    try {
      const { error } = await supabase
        .from('calendar_events')
        .update({
          title: nextObj.title,
          date: nextObj.date,
          start_hour: nextObj.startHour,
          duration_hours: nextObj.durationHours,
          color: nextObj.color,
          all_day: Boolean(nextObj.allDay),
          updated_at: new Date().toISOString(),
        })
        .eq('id', id);
      if (error) console.warn('Failed to update calendar_event:', error.message);
    } catch (err) {
      console.warn('Exception updating calendar_event:', err);
    }
  };

  const deleteEvent = async (id: string) => {
    setEvents((prev) => {
      const next = prev.filter((ev) => ev.id !== id);
      writeLocalEvents(next);
      return next;
    });

    if (String(id).startsWith('temp_')) return;
    try {
      const { error } = await supabase.from('calendar_events').delete().eq('id', id);
      if (error) console.warn('Failed to delete calendar_event:', error.message);
    } catch (err) {
      console.warn('Exception deleting calendar_event:', err);
    }
  };

  return { events, loading, createEvent, updateEvent, deleteEvent, refetch: fetchEvents };
};

