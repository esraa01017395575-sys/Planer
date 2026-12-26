import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-user-id',
}

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const { goal_id, milestones } = await req.json()

    if (!goal_id) {
      return new Response(
        JSON.stringify({ error: 'goal_id is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    if (!milestones || !Array.isArray(milestones)) {
      return new Response(
        JSON.stringify({ error: 'milestones array is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Initialize Supabase Client with headers
    const authHeader = req.headers.get('Authorization')
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? ''
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    
    const clientKey = supabaseServiceKey || supabaseAnonKey
    const headersConfig: Record<string, string> = {}
    if (authHeader) {
      headersConfig['Authorization'] = authHeader
    }
    
    const supabase = createClient(supabaseUrl, clientKey, {
      global: { headers: headersConfig }
    })

    // Get current user ID
    let userId = ""
    if (authHeader) {
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        userId = user.id
      }
    }

    // A. Clean up existing milestones and tasks for this goal
    await supabase.from("milestones").delete().eq("goal_id", goal_id)
    await supabase.from("tasks").delete().eq("goal_id", goal_id)

    const results = []

    // B. Insert milestones and their tasks
    for (let index = 0; index < milestones.length; index++) {
      const m = milestones[index]
      
      const { data: insertedMilestone, error: mErr } = await supabase
        .from("milestones")
        .insert({
          goal_id,
          title: m.title || `Phase ${index + 1}`,
          is_done: m.is_done || false,
          order_index: index,
          discription: m.duration || m.discription || m.description || "",
          due_date: m.due_date || null
        })
        .select()
        .single()

      if (mErr) {
        console.error(`Error inserting milestone ${index}:`, mErr)
        continue
      }

      if (insertedMilestone && m.tasks && Array.isArray(m.tasks)) {
        const tasksToInsert = m.tasks.map((t: any) => ({
          user_id: userId || null,
          title: t.title,
          description: `${t.description || ""}\n\n[Phase: ${insertedMilestone.title}]`,
          priority: t.priority || "medium",
          status: t.status || "todo",
          goal_id: goal_id,
          milestone_id: insertedMilestone.id,
          due_date: new Date().toISOString().split('T')[0],
          created_at: new Date().toISOString()
        }))

        // Try inserting with milestone_id. Fall back to omitting milestone_id if column missing.
        const { error: tErr } = await supabase.from("tasks").insert(tasksToInsert)
        if (tErr) {
          console.warn("Retrying task insert without milestone_id in Edge Function...", tErr.message)
          const tasksWithoutMilestoneId = tasksToInsert.map(({ milestone_id, ...rest }: any) => rest)
          const { error: tRetryErr } = await supabase.from("tasks").insert(tasksWithoutMilestoneId)
          if (tRetryErr) console.error("Error inserting tasks on fallback in Edge Function:", tRetryErr)
        }
      }

      results.push(insertedMilestone)
    }

    // C. Update goal status/metadata
    await supabase
      .from("goals")
      .update({
        progress: 0,
        metadata: {
          ai_generated: true,
          generated_at: new Date().toISOString(),
          current_phase: milestones[0]?.title || "Foundations"
        }
      })
      .eq("id", goal_id)

    return new Response(
      JSON.stringify({ success: true, milestonesInserted: results.length }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
