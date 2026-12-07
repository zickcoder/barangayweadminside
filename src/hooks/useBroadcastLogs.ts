import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/services/supabase'
import type { BroadcastLog, IncomingIncident } from '@/types'

export interface AcknowledgementRecord {
  id?: string
  alert_id: string
  device_id: string
  resident_name?: string
  email?: string
  barangay?: string
  purok_subdivision?: string
  acknowledged_at: string
}

export function useBroadcastLogs() {
  return useQuery({
    queryKey: ['broadcast-logs'],
    queryFn: async (): Promise<BroadcastLog[]> => {
      const { data, error } = await supabase
        .from('alerts')
        .select('*')
        .order('created_at', { ascending: false })

      if (error) throw error
      
      // Map alerts records to the expected BroadcastLog layout format
      return (data || []).map((alert: any) => ({
        id: alert.id,
        incident_id: alert.incident_id || null,
        alert_id: alert.id,
        title: alert.title,
        message: alert.message,
        language: alert.language || 'English',
        operator: alert.operator || 'Administrator',
        priority: alert.priority,
        emergency_type: alert.emergency_type || 'OTHER',
        channel: 'Mobile Application',
        broadcast_time: alert.created_at,
        status: 'SENT',
      }))
    },
    staleTime: 30000,
  })
}

export function useReceivedCommunications() {
  return useQuery({
    queryKey: ['received-communications'],
    queryFn: async (): Promise<IncomingIncident[]> => {
      const { data, error } = await supabase
        .from('incoming_incidents')
        .select('*')
        .order('created_at', { ascending: false })

      if (error) throw error
      return data || []
    },
    staleTime: 30000,
  })
}

export function useAlertAcknowledgements(alertId?: string) {
  return useQuery({
    queryKey: ['acknowledgements', alertId],
    queryFn: async (): Promise<AcknowledgementRecord[]> => {
      if (!alertId) return []
      try {
        const { data, error } = await supabase
          .from('notification_acknowledgements')
          .select('*')
          .eq('alert_id', alertId)
          .order('acknowledged_at', { ascending: false })

        if (error) {
          console.warn('Could not fetch acknowledgements:', error.message)
          return []
        }
        return data || []
      } catch (err) {
        console.warn('Failed to load acknowledgements', err)
        return []
      }
    },
    enabled: !!alertId,
    refetchInterval: 5000,
  })
}

export function useAllAcknowledgements() {
  return useQuery({
    queryKey: ['all-acknowledgements'],
    queryFn: async (): Promise<AcknowledgementRecord[]> => {
      try {
        const { data, error } = await supabase
          .from('notification_acknowledgements')
          .select('*')
          .order('acknowledged_at', { ascending: false })

        if (error) return []
        return data || []
      } catch {
        return []
      }
    },
    staleTime: 15000,
  })
}
