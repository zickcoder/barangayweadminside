import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/services/supabase'
import type { InformativeTemplate } from '@/types'

export const DEFAULT_INFORMATIVE_TEMPLATES: Omit<InformativeTemplate, 'id'>[] = [
  {
    emoji: '💉',
    label: 'Medical Mission',
    title: 'Free Medical & Dental Mission / Vaccination Drive',
    message: 'Ipinababatid sa lahat ng mga residente na may libreng Medical at Dental Mission na ibibigay ng inyong Barangay Health Center. Lahat ay maaring pumunta at walang bayad ang serbisyo. Magdala ng valid ID.',
  },
  {
    emoji: '⚡',
    label: 'Power Maintenance',
    title: 'Meralco Scheduled Power Maintenance Advisory',
    message: 'Ipinababatid na magkakaroon ng scheduled na power maintenance sa inyong lugar. Mangyaring i-unplug ang inyong mga appliances at kagamitan bago mawalan ng kuryente. Paumanhin sa abala at salamat sa inyong pag-unawa.',
  },
  {
    emoji: '🚚',
    label: 'Relief Distribution',
    title: 'Barangay Relief Goods & Aid Distribution',
    message: 'Ipinababatid sa lahat ng mga residente na may pamamahagi ng relief goods at tulong mula sa Barangay. Pumunta sa itinalagang distribusyon area na may dala-dalang valid ID. Muna ang mga senior citizens, PWDs, at solo parents.',
  },
  {
    emoji: '🧹',
    label: 'Community Clean-Up',
    title: 'Oplan Linis: Community Clean-Up Drive (Dengue Prevention)',
    message: 'Bilang bahagi ng aming Oplan Linis at Dengue Prevention Program, hinahangad naming makiisa ang lahat ng mga residente sa Community Clean-Up Drive sa inyong lugar. Iwasan ang nakatubong tubig at alisin ang basura sa paligid ng inyong tahanan.',
  },
  {
    emoji: '🚧',
    label: 'Road Maintenance',
    title: 'Road Maintenance & Traffic Re-routing Advisory',
    message: 'Ipinababatid na magkakaroon ng road maintenance work sa inyong lugar. Mangyaring gumamit ng alternatibong ruta at maging maingat sa pagbibiyahe. Paumanhin sa abala at salamat sa inyong pag-unawa.',
  },
  {
    emoji: '🏫',
    label: 'Class Suspension',
    title: 'Class Suspension & Public Safety Advisory',
    message: 'Ipinababatid sa lahat ng mga magulang at estudyante: Nasuspinde ang klase sa lahat ng paaralan sa North Caloocan ngayon. Mangyaring manatili sa tahanan at maging ligtas. Subaybayan ang opisyal na anunsyo para sa karagdagang impormasyon.',
  },
]

const QUERY_KEY = ['informative-templates']

export function useInformativeTemplates() {
  return useQuery({
    queryKey: QUERY_KEY,
    queryFn: async (): Promise<InformativeTemplate[]> => {
      const { data, error } = await supabase
        .from('informative_templates')
        .select('*')
        .order('created_at', { ascending: true })

      if (error) {
        console.error('Fetch informative_templates error:', error)
        throw new Error(error.message || 'Failed to load informative templates')
      }

      // Auto-seed default templates on first load if table is empty
      if (!data || data.length === 0) {
        const seedRows = DEFAULT_INFORMATIVE_TEMPLATES.map((tpl) => ({
          id: crypto.randomUUID(),
          ...tpl,
        }))
        const { data: seeded, error: seedError } = await supabase
          .from('informative_templates')
          .insert(seedRows)
          .select()

        if (seedError) {
          console.error('Seed informative_templates error:', seedError)
          throw new Error(seedError.message || 'Failed to seed default templates')
        }
        return seeded || []
      }

      return data
    },
    staleTime: 30000,
    retry: false,
  })
}

export function useCreateInformativeTemplate() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (template: Omit<InformativeTemplate, 'id' | 'created_at' | 'updated_at'>) => {
      const payload = {
        id: crypto.randomUUID(),
        emoji: template.emoji || '📢',
        label: template.label.trim(),
        title: template.title.trim(),
        message: template.message.trim(),
      }
      const { data, error } = await supabase
        .from('informative_templates')
        .insert(payload)
        .select()
        .single()

      if (error) throw new Error(error.message || 'Failed to create template')
      return data as InformativeTemplate
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEY })
    },
  })
}

export function useUpdateInformativeTemplate() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, emoji, label, title, message }: Partial<InformativeTemplate> & { id: string }) => {
      const payload: Record<string, string> = {
        updated_at: new Date().toISOString(),
      }
      if (emoji !== undefined) payload.emoji = emoji
      if (label !== undefined) payload.label = label.trim()
      if (title !== undefined) payload.title = title.trim()
      if (message !== undefined) payload.message = message.trim()

      const { data, error } = await supabase
        .from('informative_templates')
        .update(payload)
        .eq('id', id)
        .select()
        .single()

      if (error) throw new Error(error.message || 'Failed to update template')
      return data as InformativeTemplate
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEY })
    },
  })
}

export function useDeleteInformativeTemplate() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('informative_templates')
        .delete()
        .eq('id', id)

      if (error) throw new Error(error.message || 'Failed to delete template')
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEY })
    },
  })
}
