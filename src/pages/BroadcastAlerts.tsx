import { useState, useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  Bot, Check, Wand2, Send, Trash2, Info,
  Smartphone, AlertTriangle, Eye, X, Loader2, CheckCircle2, MapPin, Sparkles,
  Plus, Pencil, ArrowLeft,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Select } from '@/components/ui/select'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { AlertPriorityBadge } from '@/components/shared/StatusBadge'
import { useBroadcastAlert } from '@/hooks/useAlerts'
import {
  useInformativeTemplates,
  useCreateInformativeTemplate,
  useUpdateInformativeTemplate,
  useDeleteInformativeTemplate,
  DEFAULT_INFORMATIVE_TEMPLATES,
} from '@/hooks/useInformativeTemplates'
import { generateEnglishAlert, generateTagalogAlert, generateTaglishAlert, isGeminiConfigured } from '@/services/aiService'
import { updateIncidentStatus } from '@/services/incidentApi'
import type { BroadcastFormData, IncomingIncident, InformativeTemplate } from '@/types'

const TEMPLATE_ICON_OPTIONS = [
  '📢', '💉', '⚡', '🚚', '🧹', '🚧', '🏫', '🌊',
  '🔥', '🚨', '🏥', '🛡️', '📋', '💧', '🌪️', '🩺',
]

const NORTH_CALOOCAN_BARANGAYS = [
  'Barangay 165 (Bagbaguin)',
  'Barangay 166 (Kaybiga)',
  'Barangay 167 (Llano)',
  'Barangay 168 (Deparo)',
  'Barangay 169 (BF Homes / Deparo)',
  'Barangay 170 (Deparo)',
  'Barangay 171 (Bagumbong)',
  'Barangay 172 (Urduja Village)',
  'Barangay 173 (Congress Village)',
  'Barangay 174 (Camarin)',
  'Barangay 175 (Camarin)',
  'Barangay 176 (Bagong Silang)',
  'Barangay 177 (Camarin / Cielito)',
  'Barangay 178 (Camarin)',
  'Barangay 179 (Amparo)',
  'Barangay 180 (Tala)',
  'Barangay 181 (Pangarap Village)',
  'Barangay 182 (Pangarap Village)',
  'Barangay 183 (Tala)',
  'Barangay 184 (Tala)',
  'Barangay 185 (Malaria)',
  'Barangay 186 (Barracks / Tala)',
  'Barangay 187 (Barrio San Jose)',
  'Barangay 188 (Tala)',
]

function formatCombinedLocation(barangays: string[], specific?: string): string {
  const cleanSpecific = (specific || '').trim()
  const joinedBarangays = barangays.join(', ')
  if (cleanSpecific && joinedBarangays) return `${cleanSpecific}, ${joinedBarangays}, North Caloocan`
  if (joinedBarangays) return `${joinedBarangays}, North Caloocan`
  if (cleanSpecific) return `${cleanSpecific}, North Caloocan`
  return 'North Caloocan'
}

// ─── Zod Schema ───────────────────────────────────────────────────────────────
const schema = z.object({
  title: z.string().min(5, 'Title must be at least 5 characters'),
  description: z.string().min(5, 'Message must be at least 5 characters'),
  location: z.string().optional(),
  priority: z.enum(['WARNING', 'EMERGENCY', 'INFORMATIVE']),
  emergency_type: z.enum(['FIRE', 'FLOOD', 'CRIME', 'MEDICAL', 'EARTHQUAKE', 'OTHER', 'INFORMATIVE']),
  language: z.enum(['English', 'Tagalog', 'Taglish']),
  channel: z.literal('Mobile Application'),
  operator: z.string().min(1, 'Operator name is required'),
})

type FormValues = z.infer<typeof schema>

export default function BroadcastAlerts() {
  const location = useLocation()
  const navigate = useNavigate()
  const prefillIncident = location.state?.incident as IncomingIncident | undefined
  const prefilledMessage = location.state?.prefilledMessage as string | undefined
  const prefilledTitle = location.state?.title as string | undefined
  const prefilledPriority = location.state?.priority as 'WARNING' | 'EMERGENCY' | 'INFORMATIVE' | undefined
  const prefilledType = location.state?.emergency_type as FormValues['emergency_type'] | undefined
  const broadcastMutation = useBroadcastAlert()

  const [previewOpen, setPreviewOpen] = useState(false)
  const [successModalOpen, setSuccessModalOpen] = useState(false)
  const [isBroadcasting, setIsBroadcasting] = useState(false)
  const [selectedBarangays, setSelectedBarangays] = useState<string[]>([])
  const [locationModalOpen, setLocationModalOpen] = useState(false)

  // Online Informative Templates state (right-side panel)
  const { data: templatesData = [], isLoading: templatesLoading, error: templatesError } = useInformativeTemplates()
  const createTemplateMutation = useCreateInformativeTemplate()
  const updateTemplateMutation = useUpdateInformativeTemplate()
  const deleteTemplateMutation = useDeleteInformativeTemplate()

  const [templateMode, setTemplateMode] = useState<'list' | 'add' | 'edit'>('list')
  const [editingTemplateId, setEditingTemplateId] = useState<string | null>(null)
  const [tplEmoji, setTplEmoji] = useState('📢')
  const [tplLabel, setTplLabel] = useState('')
  const [tplTitle, setTplTitle] = useState('')
  const [tplMessage, setTplMessage] = useState('')
  const [tplError, setTplError] = useState('')
  const [confirmDeleteTpl, setConfirmDeleteTpl] = useState(false)

  // AI & Right panel state
  const [generatingAi, setGeneratingAi] = useState(false)
  const [selectedLanguage, setSelectedLanguage] = useState<'English' | 'Tagalog' | 'Taglish' | null>(null)
  const [aiError, setAiError] = useState('')
  const [panelVisible, setPanelVisible] = useState(!!prefillIncident)

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: prefilledTitle ?? (prefillIncident ? `${prefillIncident.incident_type} Alert — ${prefillIncident.location}` : ''),
      description: prefilledMessage ?? prefillIncident?.description ?? '',
      location: prefillIncident?.location ?? '',
      priority: prefilledPriority ?? ((prefillIncident?.priority === 'CRITICAL' || prefillIncident?.priority === 'HIGH') ? 'EMERGENCY' : 'WARNING'),
      emergency_type: prefilledType ?? ((prefillIncident?.incident_type as FormValues['emergency_type']) ?? 'OTHER'),
      language: 'English',
      channel: 'Mobile Application',
      operator: 'Administrator',
    },
  })

  // Sync form values whenever navigation or state changes
  useEffect(() => {
    if (prefillIncident) {
      reset({
        title: prefilledTitle ?? `${prefillIncident.incident_type} Alert — ${prefillIncident.location}`,
        description: prefilledMessage ?? prefillIncident.description ?? '',
        location: prefillIncident.location ?? 'North Caloocan City',
        priority: prefilledPriority ?? ((prefillIncident.priority === 'CRITICAL' || prefillIncident.priority === 'HIGH') ? 'EMERGENCY' : 'WARNING'),
        emergency_type: prefilledType ?? ((prefillIncident.incident_type as FormValues['emergency_type']) ?? 'OTHER'),
        language: 'English',
        channel: 'Mobile Application',
        operator: 'Administrator',
      })
      setPanelVisible(true)
      setAiError('')
    } else if (prefilledMessage || prefilledTitle) {
      reset({
        title: prefilledTitle ?? '',
        description: prefilledMessage ?? '',
        location: '',
        priority: prefilledPriority ?? 'INFORMATIVE',
        emergency_type: prefilledType ?? 'INFORMATIVE',
        language: 'English',
        channel: 'Mobile Application',
        operator: 'Administrator',
      })
      setPanelVisible(false)
      setAiError('')
    } else {
      reset({
        title: '',
        description: '',
        location: '',
        priority: 'WARNING',
        emergency_type: 'OTHER',
        language: 'English',
        channel: 'Mobile Application',
        operator: 'Administrator',
      })
      setPanelVisible(false)
      setAiError('')
    }
  }, [location.key, location.state, prefillIncident?.id, prefilledMessage, prefilledTitle])

  const watchedValues = watch()

  const getAiContext = () => {
    const rawDescription = (prefillIncident?.description || watchedValues.description || '').trim()
    return {
      incidentType: (watchedValues.emergency_type === 'INFORMATIVE' ? 'OTHER' : watchedValues.emergency_type) as 'FIRE' | 'FLOOD' | 'CRIME' | 'MEDICAL' | 'EARTHQUAKE' | 'OTHER',
      priority: (prefillIncident?.priority ?? 'MEDIUM') as 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL',
      location: (prefillIncident?.location ?? 'North Caloocan City').trim(),
      description: rawDescription,
    }
  }

  const handleGenerateAi = async (lang: 'English' | 'Tagalog' | 'Taglish') => {
    if (!isGeminiConfigured()) {
      setAiError('Gemini API key is not configured. Add VITE_GEMINI_API_KEY to your .env file.')
      return
    }
    const ctx = getAiContext()
    if (!ctx.description) {
      setAiError('No incident description found. Fill in the Alert Message field or open this from an incoming incident.')
      return
    }
    setAiError('')
    setGeneratingAi(true)
    setSelectedLanguage(lang)
    try {
      let text = ''
      if (lang === 'English') {
        text = await generateEnglishAlert(ctx)
      } else if (lang === 'Tagalog') {
        text = await generateTagalogAlert(ctx)
      } else {
        text = await generateTaglishAlert(ctx)
      }
      setValue('language', lang)
      setValue('description', text)
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Failed to generate alert')
    } finally {
      setGeneratingAi(false)
      setSelectedLanguage(null)
    }
  }

  const applyTemplate = (tpl: Omit<InformativeTemplate, 'id'>) => {
    setValue('title', tpl.title)
    setValue('description', tpl.message)
    setValue('priority', 'INFORMATIVE')
    setValue('emergency_type', 'INFORMATIVE')
    setAiError('')
  }

  const openAddTemplate = () => {
    setTemplateMode('add')
    setEditingTemplateId(null)
    setTplEmoji('📢')
    setTplLabel('')
    setTplTitle('')
    setTplMessage('')
    setTplError('')
    setConfirmDeleteTpl(false)
  }

  const openEditTemplate = (tpl: InformativeTemplate) => {
    setTemplateMode('edit')
    setEditingTemplateId(tpl.id)
    setTplEmoji(tpl.emoji || '📢')
    setTplLabel(tpl.label)
    setTplTitle(tpl.title)
    setTplMessage(tpl.message)
    setTplError('')
    setConfirmDeleteTpl(false)
  }

  const closeTemplateEditor = () => {
    setTemplateMode('list')
    setEditingTemplateId(null)
    setTplError('')
    setConfirmDeleteTpl(false)
  }

  const handleSaveTemplate = async () => {
    if (!tplLabel.trim() || !tplTitle.trim() || !tplMessage.trim()) {
      setTplError('Please fill in the button label, alert title, and message.')
      return
    }
    setTplError('')
    try {
      if (templateMode === 'add') {
        await createTemplateMutation.mutateAsync({
          emoji: tplEmoji,
          label: tplLabel,
          title: tplTitle,
          message: tplMessage,
        })
      } else if (templateMode === 'edit' && editingTemplateId) {
        await updateTemplateMutation.mutateAsync({
          id: editingTemplateId,
          emoji: tplEmoji,
          label: tplLabel,
          title: tplTitle,
          message: tplMessage,
        })
      }
      closeTemplateEditor()
    } catch (err) {
      setTplError(err instanceof Error ? err.message : 'Failed to save template to database.')
    }
  }

  const handleDeleteTemplate = async () => {
    if (!editingTemplateId) return
    setTplError('')
    try {
      await deleteTemplateMutation.mutateAsync(editingTemplateId)
      closeTemplateEditor()
    } catch (err) {
      setTplError(err instanceof Error ? err.message : 'Failed to delete template.')
    }
  }

  const displayedTemplates: InformativeTemplate[] =
    templatesData.length > 0
      ? templatesData
      : DEFAULT_INFORMATIVE_TEMPLATES.map((t, idx) => ({ id: `default-${idx}`, ...t }))

  const handleBroadcastClick = () => {
    handleSubmit(() => setPreviewOpen(true))()
  }

  const handleCloseSuccessModal = () => {
    setSuccessModalOpen(false)
    setTimeout(() => {
      reset({
        title: '',
        description: '',
        location: '',
        priority: 'WARNING',
        emergency_type: 'OTHER',
        language: 'English',
        channel: 'Mobile Application',
        operator: 'Administrator',
      })
      setPanelVisible(false)
      setSelectedBarangays([])
      if (typeof window !== 'undefined' && window.history?.replaceState) {
        window.history.replaceState({}, document.title, window.location.pathname)
      }
    }, 200)
  }

  const toggleBarangay = (brgy: string) => {
    setSelectedBarangays((prev) =>
      prev.includes(brgy) ? prev.filter((item) => item !== brgy) : [...prev, brgy]
    )
  }

  const onBroadcastConfirm = async (data: FormValues) => {
    setIsBroadcasting(true)
    try {
      const resolvedLocation = prefillIncident
        ? data.location
        : formatCombinedLocation(selectedBarangays, data.location)

      await broadcastMutation.mutateAsync({
        form: {
          ...(data as BroadcastFormData),
          location: resolvedLocation,
        },
        incidentId: prefillIncident?.id,
      })

      if (prefillIncident?.id) {
        await updateIncidentStatus(prefillIncident.id, 'Broadcasted')
      }

      setTimeout(() => {
        setIsBroadcasting(false)
        setPreviewOpen(false)
        setSuccessModalOpen(true)
      }, 700)
    } catch (err) {
      setIsBroadcasting(false)
      console.error('Broadcast failed:', err)
    }
  }

  const defaultDescription = (prefillIncident?.description ?? '').trim()
  const showRightPanel = panelVisible && !!prefillIncident
  const isInformative = watchedValues.priority === 'INFORMATIVE'

  return (
    <div className="space-y-5">
      <div>
        <h2 className="page-title">Broadcast Alerts</h2>
        <p className="page-subtitle">
          Compose and broadcast emergency or informative notifications to residents
        </p>
      </div>

      {/* Pre-fill notice */}
      {prefillIncident && (
        <div className="flex items-start gap-3 p-4 rounded-xl border border-accent/30 bg-accent/8">
          <AlertTriangle className="w-5 h-5 text-accent flex-shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-foreground">
              Pre-filled from Incident: <span className="font-mono text-accent">{prefillIncident.incident_id}</span>
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {prefillIncident.source_subsystem} · {prefillIncident.location}
            </p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="text-xs text-muted-foreground hover:text-foreground h-7 px-2"
            onClick={() => {
              navigate('/broadcast', { replace: true, state: null })
            }}
          >
            Clear Prefill
          </Button>
        </div>
      )}

      {/* Notice if prefilled from AI Analytics */}
      {!prefillIncident && (prefilledTitle || prefilledMessage) && (
        <div className="flex items-start gap-3 p-4 rounded-xl border border-primary/30 bg-primary/8">
          <Sparkles className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-foreground">
              Pre-filled from AI Analytics Recommendation
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {prefilledTitle} — Ready for review and broadcast
            </p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="text-xs text-muted-foreground hover:text-foreground h-7 px-2"
            onClick={() => {
              navigate('/broadcast', { replace: true, state: null })
            }}
          >
            Clear Prefill
          </Button>
        </div>
      )}

      <div className="grid gap-5 grid-cols-1 lg:grid-cols-12 items-start">
        {/* ─── LEFT: Broadcast Form (7 cols on desktop) ─── */}
        <div className="lg:col-span-7">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                <Send className="w-4 h-4 text-primary" />
              </div>
              <CardTitle>Broadcast Form</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <form className="space-y-4">
              {/* Title */}
              <div className="space-y-1.5">
                <Label htmlFor="title">Alert Title *</Label>
                <Input
                  id="title"
                  placeholder="e.g. Fire Emergency — Zone 4, Camarin"
                  {...register('title')}
                />
                {errors.title && (
                  <p className="text-xs text-destructive">{errors.title.message}</p>
                )}
              </div>

              {/* Target Area / Location (Only for Manual Broadcast) */}
              {!prefillIncident && (
                <div className="space-y-1.5">
                  <Label className="flex items-center justify-between">
                    <span>Target Area / Location (Optional)</span>
                    <span className="text-[10px] text-muted-foreground font-normal">
                      Click to choose Barangay or specific area
                    </span>
                  </Label>
                  <button
                    type="button"
                    onClick={() => setLocationModalOpen(true)}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-md border border-input bg-background hover:bg-muted/50 text-sm text-left transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2 min-w-0 truncate">
                      <MapPin className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                      <span className="truncate font-medium text-foreground">
                        {formatCombinedLocation(selectedBarangays, watchedValues.location)}
                      </span>
                    </span>
                    <span className="text-[11px] font-semibold text-primary flex-shrink-0">
                      Change
                    </span>
                  </button>
                </div>
              )}

              {/* Description */}
              <div className="space-y-1.5">
                <Label htmlFor="description">Alert Message *</Label>
                <Textarea
                  id="description"
                  placeholder="Official alert message to be sent to residents..."
                  rows={5}
                  {...register('description')}
                />
                {errors.description && (
                  <p className="text-xs text-destructive">{errors.description.message}</p>
                )}

                {/* Summarize AI alert buttons below input box */}
                {!isInformative && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 px-0.5">
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Bot className="w-3.5 h-3.5 text-primary" />
                      <span className="text-[11px] font-medium">Summarize AI Alert:</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={generatingAi || (!defaultDescription && !watchedValues.description?.trim())}
                        onClick={() => handleGenerateAi('English')}
                        className="h-7 px-2.5 text-[11px] font-medium gap-1 hover:border-primary/50 hover:bg-primary/5"
                      >
                        {generatingAi && selectedLanguage === 'English' ? (
                          <Loader2 className="w-3 h-3 animate-spin text-primary" />
                        ) : (
                          <Wand2 className="w-3 h-3 text-primary" />
                        )}
                        English
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={generatingAi || (!defaultDescription && !watchedValues.description?.trim())}
                        onClick={() => handleGenerateAi('Tagalog')}
                        className="h-7 px-2.5 text-[11px] font-medium gap-1 hover:border-primary/50 hover:bg-primary/5"
                      >
                        {generatingAi && selectedLanguage === 'Tagalog' ? (
                          <Loader2 className="w-3 h-3 animate-spin text-primary" />
                        ) : (
                          <Wand2 className="w-3 h-3 text-primary" />
                        )}
                        Tagalog
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={generatingAi || (!defaultDescription && !watchedValues.description?.trim())}
                        onClick={() => handleGenerateAi('Taglish')}
                        className="h-7 px-2.5 text-[11px] font-medium gap-1 hover:border-primary/50 hover:bg-primary/5"
                      >
                        {generatingAi && selectedLanguage === 'Taglish' ? (
                          <Loader2 className="w-3 h-3 animate-spin text-primary" />
                        ) : (
                          <Wand2 className="w-3 h-3 text-primary" />
                        )}
                        Taglish
                      </Button>
                    </div>
                  </div>
                )}
                {generatingAi && (
                  <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground px-1 animate-pulse">
                    <Loader2 className="w-3 h-3 animate-spin text-primary" />
                    <span>AI is summarizing alert in {selectedLanguage}...</span>
                  </div>
                )}
                {aiError && (
                  <p className="text-xs text-destructive bg-destructive/10 p-2 rounded-lg mt-1">{aiError}</p>
                )}
              </div>

              {/* Alert Priority + Alert Type */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="priority">Alert Priority *</Label>
                  <Select id="priority" {...register('priority')}>
                    <option value="WARNING">🔔 Notification</option>
                    <option value="EMERGENCY">🚨 Emergency Notification</option>
                    <option value="INFORMATIVE">ℹ️ Informative Alert</option>
                  </Select>
                  {/* Visual indicator when Informative is selected */}
                  {isInformative && (
                    <p className="text-[10px] text-blue-500 font-medium flex items-center gap-1 mt-0.5">
                      <Info className="w-3 h-3" /> Non-emergency community advisory
                    </p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="emergency_type">Alert Type *</Label>
                  <Select id="emergency_type" {...register('emergency_type')}>
                    <option value="OTHER">📋 General</option>
                    <option value="INFORMATIVE">ℹ️ Community Advisory</option>
                    <option value="FIRE">🔥 Fire</option>
                    <option value="FLOOD">🌊 Flood</option>
                    <option value="CRIME">🚔 Crime</option>
                    <option value="MEDICAL">🏥 Medical</option>
                    <option value="EARTHQUAKE">⛰️ Earthquake</option>
                  </Select>
                </div>
              </div>

              {/* Channel */}
              <div className="space-y-1.5">
                <Label htmlFor="channel">
                  <Smartphone className="w-3.5 h-3.5 inline mr-1" />
                  Channels To Notify
                </Label>
                <Select id="channel" {...register('channel')} disabled>
                  <option value="Mobile Application">📱 Mobile Application</option>
                </Select>
              </div>

              {/* Operator */}
              <div className="space-y-1.5">
                <Label htmlFor="operator">Operator Name</Label>
                <Input
                  id="operator"
                  placeholder="Administrator"
                  {...register('operator')}
                />
              </div>

              {/* Actions */}
              <div className="flex gap-2 pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => { reset(); setSelectedBarangays([]); setPanelVisible(false) }}
                  className="gap-2"
                >
                  <Trash2 className="w-4 h-4" />
                  Clear
                </Button>
                <Button
                  type="button"
                  onClick={handleBroadcastClick}
                  disabled={broadcastMutation.isPending}
                  className={`flex-1 gap-2 ${isInformative ? 'bg-blue-600 hover:bg-blue-700 text-white' : ''}`}
                >
                  <Eye className="w-4 h-4" />
                  {broadcastMutation.isPending ? 'Broadcasting...' : 'Broadcast'}
                </Button>
              </div>

              {broadcastMutation.isError && (
                <p className="text-xs text-destructive text-center font-medium bg-destructive/10 p-2.5 rounded-lg border border-destructive/25">
                  Broadcast failed: {broadcastMutation.error instanceof Error ? broadcastMutation.error.message : 'Please check your connection.'}
                </p>
              )}
            </form>
          </CardContent>
        </Card>
        </div>

        {/* ─── RIGHT: Informative Templates & Incident Description (5 cols on desktop) ─── */}
        <div className="lg:col-span-5 space-y-4">
          {/* Informative Notification Broadcast Templates (Right Column) */}
          <Card className="border-blue-200/50 dark:border-blue-900/40 bg-blue-50/30 dark:bg-blue-950/20">
            <CardHeader className="pb-3 border-b border-blue-200/40 dark:border-blue-900/30">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-900/50 flex items-center justify-center">
                    <Info className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  </div>
                  <div>
                    <CardTitle className="text-sm font-semibold text-blue-800 dark:text-blue-300">
                      {templateMode === 'add'
                        ? 'Add New Template'
                        : templateMode === 'edit'
                          ? 'Edit Template'
                          : 'Informative Templates'}
                    </CardTitle>
                    <p className="text-[11px] text-blue-600/70 dark:text-blue-400/70 mt-0.5">
                      {templateMode === 'list'
                        ? '1-click community announcements'
                        : 'Saved online to database'}
                    </p>
                  </div>
                </div>
                {templateMode === 'list' ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={openAddTemplate}
                    disabled={!!templatesError}
                    className="h-7 px-2.5 text-[11px] font-semibold gap-1 border-blue-300/70 dark:border-blue-700/70 text-blue-700 dark:text-blue-300 hover:bg-blue-100/60 dark:hover:bg-blue-900/40"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Template
                  </Button>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={closeTemplateEditor}
                    className="h-7 px-2 text-[11px] gap-1 text-blue-700 dark:text-blue-300"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Back
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="p-3">
              {templateMode === 'list' ? (
                <div className="space-y-2.5">
                  {templatesError && (
                    <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-700 dark:text-amber-300">
                      Database table <code className="font-mono">informative_templates</code> not found yet. Run the updated <code className="font-mono">supabase-schema-update.sql</code> in Supabase SQL Editor to enable online editing &amp; adding.
                    </div>
                  )}
                  {templatesLoading ? (
                    <div className="flex items-center justify-center py-6 gap-2 text-xs text-muted-foreground">
                      <Loader2 className="w-4 h-4 animate-spin text-blue-500" />
                      Loading templates...
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {displayedTemplates.map((tpl) => {
                        const isDefaultFallback = tpl.id.startsWith('default-')
                        return (
                          <div
                            key={tpl.id}
                            onClick={() => applyTemplate(tpl)}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault()
                                applyTemplate(tpl)
                              }
                            }}
                            className="relative flex items-center gap-2.5 p-2.5 pr-8 rounded-xl border border-blue-200/60 dark:border-blue-800/50 bg-card hover:border-blue-400 dark:hover:border-blue-500 hover:bg-blue-50/80 dark:hover:bg-blue-900/30 transition-all duration-150 cursor-pointer text-left group shadow-xs"
                          >
                            <span className="text-xl flex-shrink-0">{tpl.emoji}</span>
                            <span className="text-xs font-semibold text-blue-700 dark:text-blue-300 leading-tight group-hover:text-blue-900 dark:group-hover:text-blue-100">
                              {tpl.label}
                            </span>
                            {!isDefaultFallback && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  openEditTemplate(tpl)
                                }}
                                title="Edit template"
                                className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-muted-foreground hover:text-blue-600 dark:hover:text-blue-300 hover:bg-blue-100/80 dark:hover:bg-blue-900/50 transition-colors"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  {/* Icon Picker */}
                  <div className="space-y-1.5">
                    <Label className="text-xs">Choose Icon</Label>
                    <div className="grid grid-cols-8 gap-1.5">
                      {TEMPLATE_ICON_OPTIONS.map((icon) => (
                        <button
                          key={icon}
                          type="button"
                          onClick={() => setTplEmoji(icon)}
                          className={`h-8 rounded-lg text-base flex items-center justify-center border transition-all cursor-pointer ${
                            tplEmoji === icon
                              ? 'border-blue-500 bg-blue-100 dark:bg-blue-900/60 scale-105 shadow-xs'
                              : 'border-border bg-card hover:bg-muted'
                          }`}
                        >
                          {icon}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Button Label */}
                  <div className="space-y-1">
                    <Label htmlFor="tpl-label" className="text-xs">Button Label *</Label>
                    <Input
                      id="tpl-label"
                      value={tplLabel}
                      onChange={(e) => setTplLabel(e.target.value)}
                      placeholder="e.g. Water Interruption"
                      className="h-8 text-xs"
                    />
                  </div>

                  {/* Alert Title */}
                  <div className="space-y-1">
                    <Label htmlFor="tpl-title" className="text-xs">Alert Title *</Label>
                    <Input
                      id="tpl-title"
                      value={tplTitle}
                      onChange={(e) => setTplTitle(e.target.value)}
                      placeholder="e.g. Maynilad Scheduled Water Interruption"
                      className="h-8 text-xs"
                    />
                  </div>

                  {/* Alert Message */}
                  <div className="space-y-1">
                    <Label htmlFor="tpl-message" className="text-xs">Announcement Message *</Label>
                    <Textarea
                      id="tpl-message"
                      value={tplMessage}
                      onChange={(e) => setTplMessage(e.target.value)}
                      placeholder="Enter the announcement message..."
                      rows={4}
                      className="text-xs"
                    />
                  </div>

                  {tplError && (
                    <p className="text-xs text-destructive bg-destructive/10 p-2 rounded-lg">
                      {tplError}
                    </p>
                  )}

                  {/* Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    {templateMode === 'edit' ? (
                      confirmDeleteTpl ? (
                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            onClick={handleDeleteTemplate}
                            disabled={deleteTemplateMutation.isPending}
                            className="h-8 text-xs px-2.5"
                          >
                            {deleteTemplateMutation.isPending ? 'Deleting...' : 'Confirm Delete'}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => setConfirmDeleteTpl(false)}
                            className="h-8 text-xs px-2"
                          >
                            No
                          </Button>
                        </div>
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => setConfirmDeleteTpl(true)}
                          className="h-8 text-xs text-destructive hover:text-destructive hover:bg-destructive/10 gap-1 px-2"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
                        </Button>
                      )
                    ) : (
                      <div />
                    )}

                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={closeTemplateEditor}
                        className="h-8 text-xs"
                      >
                        Cancel
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        onClick={handleSaveTemplate}
                        disabled={createTemplateMutation.isPending || updateTemplateMutation.isPending}
                        className="h-8 text-xs bg-blue-600 hover:bg-blue-700 text-white gap-1"
                      >
                        {(createTemplateMutation.isPending || updateTemplateMutation.isPending) ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Check className="w-3.5 h-3.5" />
                        )}
                        Save Template
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Right Panel: Incident Description if present */}
          {showRightPanel && (
            <Card className="border-border">
              <CardHeader className="pb-3 border-b border-border bg-muted/20">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-muted flex items-center justify-center">
                      <AlertTriangle className="w-3.5 h-3.5 text-muted-foreground" />
                    </div>
                    <div>
                      <CardTitle className="text-sm font-semibold">Default Incident Description</CardTitle>
                      <p className="text-[11px] text-muted-foreground mt-0.5">Original report from incident</p>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                    onClick={() => setPanelVisible(false)}
                    title="Hide Panel"
                  >
                    <X className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="p-4 space-y-3">
                <div className="p-3.5 rounded-xl bg-muted/40 border border-border text-xs text-foreground leading-relaxed">
                  {defaultDescription || <span className="text-muted-foreground italic">No default description available.</span>}
                </div>
                {defaultDescription && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-full gap-2 text-xs"
                    onClick={() => setValue('description', defaultDescription)}
                  >
                    <Check className="w-3.5 h-3.5" /> Use Original Description
                  </Button>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Target Area / Location Picker Modal */}
      <Dialog open={locationModalOpen} onOpenChange={setLocationModalOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-primary" />
              Select Target Area / Location
            </DialogTitle>
            <p className="text-xs text-muted-foreground">
              Click one or more Barangays, or leave as All North Caloocan for city-wide announcements.
            </p>
          </DialogHeader>

          <div className="space-y-4 py-1">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Barangay Targets (Optional)</Label>
                <span className="text-[11px] font-medium text-muted-foreground">
                  {selectedBarangays.length === 0
                    ? 'City-wide'
                    : `${selectedBarangays.length} selected`}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setSelectedBarangays([])}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg border text-xs font-semibold transition-all cursor-pointer ${
                  selectedBarangays.length === 0
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-border bg-card text-muted-foreground hover:bg-muted/50'
                }`}
              >
                <span>All North Caloocan (City-Wide)</span>
                {selectedBarangays.length === 0 && <Check className="w-3.5 h-3.5" />}
              </button>

              <div className="max-h-52 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 pr-1">
                {NORTH_CALOOCAN_BARANGAYS.map((brgy) => {
                  const isSelected = selectedBarangays.includes(brgy)
                  return (
                    <button
                      key={brgy}
                      type="button"
                      onClick={() => toggleBarangay(brgy)}
                      className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border text-xs text-left transition-all cursor-pointer ${
                        isSelected
                          ? 'border-primary bg-primary/10 text-primary font-semibold'
                          : 'border-border bg-card text-foreground hover:bg-muted/50'
                      }`}
                    >
                      <span className="truncate">{brgy}</span>
                      {isSelected && <Check className="w-3.5 h-3.5 flex-shrink-0" />}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="modal-specific-location">Specific Purok, Phase, or Venue (Optional)</Label>
              <div className="relative">
                <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  id="modal-specific-location"
                  placeholder="e.g. Phase 2, Zone 4, or Covered Court"
                  className="pl-9"
                  {...register('location')}
                />
              </div>
            </div>

            <div className="p-2.5 rounded-lg bg-muted/50 border border-border text-xs text-muted-foreground">
              Will be sent as:{' '}
              <span className="font-semibold text-foreground">
                {formatCombinedLocation(selectedBarangays, watchedValues.location)}
              </span>
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setSelectedBarangays([])
                setValue('location', '')
              }}
            >
              Reset
            </Button>
            <Button type="button" onClick={() => setLocationModalOpen(false)}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Preview + Confirm Dialog */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Preview Alert</DialogTitle>
            <p className="text-xs text-muted-foreground">Review before broadcasting to residents</p>
          </DialogHeader>

          <div className={`rounded-xl p-5 space-y-3 border ${isInformative ? 'bg-blue-50/50 dark:bg-blue-950/20 border-blue-200/50 dark:border-blue-800/40' : 'bg-muted/50 border-border'}`}>
            <div className="flex items-start gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${isInformative ? 'bg-blue-100 dark:bg-blue-900/50' : 'bg-destructive/15'}`}>
                {isInformative
                  ? <Info className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                  : <AlertTriangle className="w-5 h-5 text-destructive" />
                }
              </div>
              <div>
                <p className="font-bold text-foreground font-display">{watchedValues.title || '—'}</p>
                <div className="flex gap-2 mt-1">
                  <AlertPriorityBadge priority={watchedValues.priority} />
                  <span className="text-xs text-muted-foreground">· {watchedValues.emergency_type}</span>
                </div>
              </div>
            </div>
            <p className="text-sm text-foreground leading-relaxed">
              {watchedValues.description || 'No message entered.'}
            </p>
            <div className="flex flex-wrap items-center gap-4 text-[11px] text-muted-foreground pt-2 border-t border-border">
              <span>📍 {prefillIncident ? (watchedValues.location || 'North Caloocan') : formatCombinedLocation(selectedBarangays, watchedValues.location)}</span>
              <span>📱 {watchedValues.channel}</span>
              <span>👤 {watchedValues.operator || 'Administrator'}</span>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setPreviewOpen(false)}
              disabled={isBroadcasting || broadcastMutation.isPending}
              className="gap-2"
            >
              <X className="w-4 h-4" />
              Cancel Broadcast
            </Button>
            <Button
              onClick={handleSubmit(onBroadcastConfirm)}
              disabled={isBroadcasting || broadcastMutation.isPending}
              className={`gap-2 min-w-[140px] ${isInformative ? 'bg-blue-600 hover:bg-blue-700 text-white' : ''}`}
            >
              {isBroadcasting || broadcastMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Broadcasting...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  Broadcast Now
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── Broadcast Success Modal ─── */}
      <Dialog open={successModalOpen} onOpenChange={(open) => { if (!open) handleCloseSuccessModal() }}>
        <DialogContent className="max-w-sm text-center p-6 space-y-4 animate-in fade-in-0 zoom-in-95 duration-200">
          <DialogHeader className="space-y-3">
            <div className="mx-auto w-16 h-16 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center animate-bounce">
              <CheckCircle2 className="w-9 h-9 text-emerald-500" />
            </div>
            <DialogTitle className="text-xl font-extrabold text-foreground tracking-tight">
              Broadcasted Successfully!
            </DialogTitle>
            <p className="text-sm text-muted-foreground font-medium">
              {isInformative
                ? 'The informative notification has been sent to all residents.'
                : 'The emergency alert has been sent.'}
            </p>
          </DialogHeader>

          <DialogFooter className="pt-2">
            <Button
              onClick={handleCloseSuccessModal}
              className="w-full h-11 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-lg shadow-emerald-600/20 transition-all duration-300 hover:scale-[1.02] active:scale-95 gap-2 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
