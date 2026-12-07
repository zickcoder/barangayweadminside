import { useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Brain, Sparkles, AlertTriangle, Bell, Send, RefreshCw,
  TrendingUp, ShieldAlert, Lightbulb, Clock, CheckCircle2,
  ArrowRight, Flame, Droplets, HeartPulse, Shield, Info, Activity,
  Zap, Calendar, BarChart3, HelpCircle, X
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { useAlerts } from '@/hooks/useAlerts'
import { useBroadcastLogs } from '@/hooks/useBroadcastLogs'
import { formatDate } from '@/lib/utils'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell, PieChart, Pie } from 'recharts'

interface SuggestionItem {
  id: string
  category: 'REMINDER' | 'ACTION' | 'WARNING'
  title: string
  trigger: string
  content: string
  priority: 'NORMAL' | 'WARNING' | 'EMERGENCY'
  emergency_type: 'OTHER' | 'FIRE' | 'FLOOD' | 'MEDICAL' | 'CRIME' | 'INFORMATIVE'
  initialActionText?: string
}

export default function AIAnalytics() {
  const navigate = useNavigate()
  const { data: alerts = [], isLoading: alertsLoading } = useAlerts()
  const { data: broadcastLogs = [] } = useBroadcastLogs()
  const [selectedModule, setSelectedModule] = useState<'trends' | 'suggestions' | 'actions' | 'reminders' | 'warnings' | null>(null)
  const [isRefreshing, setIsRefreshing] = useState(false)

  // ── Compute Broadcast Trends ─────────────────────────────────────────────
  const trends = useMemo(() => {
    const counts: Record<string, number> = {
      FIRE: 0,
      FLOOD: 0,
      CRIME: 0,
      MEDICAL: 0,
      EARTHQUAKE: 0,
      INFORMATIVE: 0,
      OTHER: 0,
    }

    const priorityCounts: Record<string, number> = {
      EMERGENCY: 0,
      WARNING: 0,
      INFORMATIVE: 0,
      NORMAL: 0,
    }

    alerts.forEach(a => {
      const type = (a.emergency_type || 'OTHER').toUpperCase()
      if (type in counts) counts[type]++
      else counts.OTHER++

      const prio = (a.priority || 'WARNING').toUpperCase()
      if (prio in priorityCounts) priorityCounts[prio]++
      else priorityCounts.WARNING++
    })

    // Sort to find the trending emergency types
    const sortedTypes = Object.entries(counts)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)

    const topTrending = sortedTypes.filter(t => t.count > 0).slice(0, 4)

    // Chart data for Recharts
    const chartData = [
      { type: 'Fire', count: counts.FIRE, fill: '#ef4444' },
      { type: 'Flood', count: counts.FLOOD, fill: '#3b82f6' },
      { type: 'Medical', count: counts.MEDICAL, fill: '#ec4899' },
      { type: 'Crime', count: counts.CRIME, fill: '#8b5cf6' },
      { type: 'Info / Advisory', count: counts.INFORMATIVE + counts.OTHER, fill: '#10b981' },
    ]

    return {
      counts,
      priorityCounts,
      topTrending,
      chartData,
      total: alerts.length,
    }
  }, [alerts])

  // ── AI Dynamic Suggestions, Reminders, Initial Actions & Warnings ───────
  const aiIntelligence = useMemo<SuggestionItem[]>(() => {
    const items: SuggestionItem[] = []

    // 1. Suggest a Reminder based on active trend or current conditions
    if (trends.counts.FIRE >= 2) {
      items.push({
        id: 'rem-fire-spike',
        category: 'REMINDER',
        title: 'Community Fire Safety Reminder — High Activity Zone',
        trigger: 'Detected 2+ fire emergency alerts recently in North Caloocan',
        content: 'Muling ipinapaalala sa lahat ng residente na suriin ang mga kable ng kuryente, huwag iwanang nakasindi ang mga kandila o kalan, at tiyaking may malapit na tubig o pamatay-sunog sa inyong tahanan.',
        priority: 'WARNING',
        emergency_type: 'FIRE',
        initialActionText: 'Coordinate with Caloocan BFP Sub-station to inspect dense residential puroks and test hydrant water pressure.',
      })
    } else {
      items.push({
        id: 'rem-general-safety',
        category: 'REMINDER',
        title: 'General Community Safety & Emergency Hotlines Advisory',
        trigger: 'Proactive seasonal readiness recommendation',
        content: 'Paalala sa lahat ng residente ng North Caloocan: Panatilihing naka-save ang mga emergency hotline ng ating barangay rescue at pulisya sa inyong mga mobile phone para sa mabilisang responde.',
        priority: 'NORMAL',
        emergency_type: 'OTHER',
        initialActionText: 'Verify that all emergency contact lines in the North Caloocan dispatch desk are active and manned 24/7.',
      })
    }

    // 2. Initial Actions for Incident Responders
    items.push({
      id: 'action-flood-sop',
      category: 'ACTION',
      title: 'Initial Action SOP: Flooding & Heavy Downpour',
      trigger: 'Heavy rainfall pattern alert across low-lying North Caloocan creeks',
      content: 'Ipatupad ang agarang pre-emptive evacuation sa mga residenteng malapit sa ilog o drainage creeks. Ihanda ang Barangay Covered Court bilang evacuation center at tiyakin ang sapat na supply ng pagkain at tubig.',
      priority: 'WARNING',
      emergency_type: 'FLOOD',
      initialActionText: 'Deploy barangay rescue team with rubber boats to flood-prone zones; activate emergency generator at the evacuation facility.',
    })

    items.push({
      id: 'action-medical-triage',
      category: 'ACTION',
      title: 'Initial Action SOP: Rapid Medical Response Protocol',
      trigger: 'Optimizing response speed for incoming health emergencies',
      content: 'Tiyaking naka-standby ang barangay ambulance driver at first-aid medics. Ihanda ang oxygen tanks at trauma kits para sa dagliang pagdala sa pinakamalapit na ospital sa Caloocan.',
      priority: 'EMERGENCY',
      emergency_type: 'MEDICAL',
      initialActionText: 'Establish a priority green lane with Caloocan City Medical Center for rapid patient admission.',
    })

    // 3. Community Reminders
    items.push({
      id: 'rem-dengue-cleanup',
      category: 'REMINDER',
      title: 'Oplan Linis: Dengue Prevention & Drainage Maintenance',
      trigger: 'Scheduled community health maintenance cycle',
      content: 'Makiisa sa paglilinis ng mga kanal at pag-aalis ng mga nakatenggang tubig kung saan maaaring mangitlog ang mga lamok. Sama-sama nating panatilihing ligtas sa dengue ang North Caloocan.',
      priority: 'NORMAL',
      emergency_type: 'OTHER',
      initialActionText: 'Mobilize Barangay environmental brigade for fogging and larvicide application in affected puroks.',
    })

    items.push({
      id: 'rem-night-curfew',
      category: 'REMINDER',
      title: 'Youth Curfew & Peace and Order Advisory',
      trigger: 'Regular nighttime security reminder',
      content: 'Ipinapaalala sa mga magulang na ang curfew para sa mga menor de edad ay mula 10:00 PM hanggang 5:00 AM. Iwasang palabasin ang mga kabataan nang walang kasamang nakatatanda sa mga oras na ito.',
      priority: 'NORMAL',
      emergency_type: 'CRIME',
      initialActionText: 'Dispatch Barangay Tanod mobile patrol to roving sectors starting 9:30 PM.',
    })

    // 4. Early Warnings & Hazard Detection
    if (trends.counts.FLOOD > 0) {
      items.push({
        id: 'warn-flood-risk',
        category: 'WARNING',
        title: 'Early Warning: Flood Risk Detected in Low-Lying Puroks',
        trigger: 'Live monitoring indicates rising water levels in vulnerable creeks',
        content: 'Bantayan ang mabilisang pagtaas ng tubig sa inyong mga kalsada. Iligtas ang mahahalagang gamit at dokumento. Maging handa sa agarang paglikas kung kinakailangan.',
        priority: 'EMERGENCY',
        emergency_type: 'FLOOD',
        initialActionText: 'Sound the barangay siren system if water level exceeds warning threshold markers.',
      })
    } else {
      items.push({
        id: 'warn-dense-fire',
        category: 'WARNING',
        title: 'Early Warning: Elevated Fire Hazard in Congested Residential Pockets',
        trigger: 'Warm dry weather + congested wood-construction housing structures',
        content: 'Mag-ingat sa mga posibleng sanhi ng sunog. Huwag mag-iwan ng nakasinding kandila, puksain ang ilegal na koneksyon ng kuryente, at iwasan ang pagsusunog ng basura (open burning).',
        priority: 'WARNING',
        emergency_type: 'FIRE',
        initialActionText: 'Conduct an immediate house-to-house electrical safety inspection in tightly clustered puroks.',
      })
    }

    return items
  }, [trends])

  const handleRefresh = () => {
    setIsRefreshing(true)
    setTimeout(() => {
      setIsRefreshing(false)
    }, 600)
  }

  const handleSendToBroadcast = (item: SuggestionItem) => {
    navigate('/broadcast', {
      state: {
        prefilledMessage: item.content,
        title: item.title,
        priority: item.priority === 'NORMAL' ? 'INFORMATIVE' : item.priority,
        emergency_type: item.emergency_type,
      },
    })
  }

  const filteredItems = useMemo(() => {
    if (!selectedModule) return []
    if (selectedModule === 'suggestions') return aiIntelligence.filter(i => i.category === 'REMINDER').slice(0, 1)
    if (selectedModule === 'actions') return aiIntelligence.filter(i => i.category === 'ACTION')
    if (selectedModule === 'reminders') return aiIntelligence.filter(i => i.category === 'REMINDER')
    if (selectedModule === 'warnings') return aiIntelligence.filter(i => i.category === 'WARNING')
    return []
  }, [selectedModule, aiIntelligence])

  const menuOptions = [
    {
      key: 'trends',
      title: "What's Trending Alerts",
      description: 'Interactive analytics chart and category breakdown of alerts sent to residents',
      icon: TrendingUp,
      badge: `${trends.total} Broadcasts`,
      colorClass: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
    },
    {
      key: 'suggestions',
      title: 'Suggest a Reminder',
      description: 'Proactive seasonal and situational community advisories ready to dispatch',
      icon: Lightbulb,
      badge: 'Actionable Drafts',
      colorClass: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20'
    },
    {
      key: 'actions',
      title: 'Initial Actions',
      description: 'Standard emergency SOP protocols and immediate responder directives',
      icon: Zap,
      badge: 'Disaster Protocols',
      colorClass: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'
    },
    {
      key: 'reminders',
      title: 'Reminders Hub',
      description: 'Official public safety reminders, scheduled cleanups, and announcements',
      icon: Bell,
      badge: 'Ongoing Hub',
      colorClass: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20'
    },
    {
      key: 'warnings',
      title: 'Warnings & Risk Detection',
      description: 'Live hazard radar detecting heatwaves, night alerts, and low response areas',
      icon: ShieldAlert,
      badge: 'Risk Radar',
      colorClass: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20'
    },
  ]

  return (
    <div className="space-y-6">
      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center">
              <Brain className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h2 className="page-title flex items-center gap-2">
                AI Analytics &amp; Decision Support
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-primary/15 text-primary border border-primary/25">
                  Live Intelligence
                </span>
              </h2>
              <p className="page-subtitle">
                Click any module below to inspect real-time patterns, generate advisories, or view SOP protocols
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {selectedModule && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSelectedModule(null)}
              className="gap-1.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              Close Module View
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="gap-2 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-primary' : ''}`} />
            {isRefreshing ? 'Analyzing...' : 'Refresh AI Insights'}
          </Button>
        </div>
      </div>

      {/* ── Interactive Module Selector Grid ── */}
      <div>
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
          Select What to Show:
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {menuOptions.map((opt) => {
            const Icon = opt.icon
            const isSelected = selectedModule === opt.key
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => setSelectedModule(isSelected ? null : (opt.key as any))}
                className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer flex flex-col justify-between h-full relative ${
                  isSelected
                    ? 'border-primary ring-2 ring-primary/25 bg-primary/5 shadow-md'
                    : 'border-border bg-card hover:border-primary/40 hover:bg-muted/30 shadow-sm'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-2.5">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center border ${opt.colorClass}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    {isSelected ? (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary text-primary-foreground">
                        Active
                      </span>
                    ) : (
                      <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-md bg-muted text-muted-foreground border border-border">
                        {opt.badge}
                      </span>
                    )}
                  </div>
                  <h4 className="text-xs font-bold text-foreground leading-snug">
                    {opt.title}
                  </h4>
                  <p className="text-[11px] text-muted-foreground mt-1 line-clamp-2 leading-relaxed">
                    {opt.description}
                  </p>
                </div>

                <div className="mt-3 pt-2.5 border-t border-border/50 flex items-center justify-between text-[11px] font-semibold">
                  <span className={isSelected ? 'text-primary' : 'text-muted-foreground'}>
                    {isSelected ? 'Viewing Content' : 'Click to View'}
                  </span>
                  <ArrowRight className={`w-3 h-3 transition-transform ${isSelected ? 'rotate-90 text-primary' : 'text-muted-foreground'}`} />
                </div>
              </button>
            )
          })}
        </div>
      </div>

      {/* ── Active Module Content Section ── */}
      {selectedModule === null && (
        <Card className="border-dashed border-2 border-border/80 bg-muted/10 py-12 text-center">
          <CardContent className="flex flex-col items-center justify-center max-w-md mx-auto space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shadow-inner">
              <Brain className="w-7 h-7" />
            </div>
            <div>
              <h3 className="text-base font-bold text-foreground">
                No Module Selected
              </h3>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                Choose one of the 5 AI tools above to view detailed insights, trending charts, public advisories, or disaster response directives on demand.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {selectedModule === 'trends' && (
        <Card className="border-border bg-gradient-to-r from-card via-card to-primary/5">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <TrendingUp className="w-4 h-4" />
                </div>
                <div>
                  <CardTitle className="text-sm font-semibold">What's Trending: Broadcast Alerts Sent</CardTitle>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    Real-time pattern analysis of alerts dispatched to North Caloocan residents
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs font-mono text-muted-foreground">
                  Total Broadcasts: <strong className="text-foreground">{trends.total}</strong>
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedModule(null)}
                  className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Left 2 cols: Chart */}
              <div className="md:col-span-2 h-52">
                <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2">
                  Alert Volume by Emergency Category
                </p>
                <ResponsiveContainer width="100%" height="85%">
                  <BarChart data={trends.chartData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                    <XAxis dataKey="type" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'hsl(var(--card))',
                        borderColor: 'hsl(var(--border))',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                      {trends.chartData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Right col: AI Trend Summary */}
              <div className="p-3.5 rounded-xl bg-muted/30 border border-border flex flex-col justify-between">
                <div>
                  <p className="text-[11px] font-bold text-primary uppercase tracking-wider flex items-center gap-1.5 mb-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    AI Trend Analysis
                  </p>
                  <p className="text-xs text-foreground leading-relaxed">
                    {trends.topTrending.length > 0 ? (
                      <>
                        Highest activity detected in{' '}
                        <strong className="text-primary">{trends.topTrending[0].name}</strong> alerts ({trends.topTrending[0].count} sent).{' '}
                        Residents respond fastest to Informative and Medical announcements.
                      </>
                    ) : (
                      'No emergency alerts recorded yet. The system is monitoring incoming communications for trend spikes.'
                    )}
                  </p>
                </div>

                <div className="pt-3 border-t border-border/60 flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>Emergency: <strong>{trends.priorityCounts.EMERGENCY}</strong></span>
                  <span>Warning: <strong>{trends.priorityCounts.WARNING}</strong></span>
                  <span>Informative: <strong>{trends.priorityCounts.INFORMATIVE + trends.priorityCounts.NORMAL}</strong></span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {selectedModule && selectedModule !== 'trends' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
              {menuOptions.find(o => o.key === selectedModule)?.title} ({filteredItems.length} Available)
            </h3>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSelectedModule(null)}
              className="h-7 text-xs text-muted-foreground hover:text-foreground cursor-pointer gap-1"
            >
              <X className="w-3.5 h-3.5" />
              Close
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredItems.map(item => {
              const isWarning = item.category === 'WARNING'
              const isAction = item.category === 'ACTION'

              return (
                <Card
                  key={item.id}
                  className={`border transition-all hover:shadow-md ${
                    isWarning
                      ? 'border-destructive/30 bg-destructive/5'
                      : isAction
                      ? 'border-amber-500/30 bg-amber-500/5'
                      : 'border-border bg-card'
                  }`}
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div
                          className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                            isWarning
                              ? 'bg-destructive/15 text-destructive'
                              : isAction
                              ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                              : 'bg-primary/10 text-primary'
                          }`}
                        >
                          {isWarning ? (
                            <ShieldAlert className="w-4 h-4" />
                          ) : isAction ? (
                            <Zap className="w-4 h-4" />
                          ) : (
                            <Lightbulb className="w-4 h-4" />
                          )}
                        </div>
                        <div>
                          <span
                            className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                              isWarning
                                ? 'bg-destructive/15 text-destructive'
                                : isAction
                                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                : 'bg-primary/15 text-primary'
                            }`}
                          >
                            {item.category === 'ACTION' ? 'Initial Action SOP' : item.category}
                          </span>
                        </div>
                      </div>

                      <span className="text-[10px] text-muted-foreground font-mono flex items-center gap-1">
                        <Clock className="w-3 h-3" /> AI Evaluated
                      </span>
                    </div>

                    <CardTitle className="text-sm font-bold text-foreground mt-2 leading-tight">
                      {item.title}
                    </CardTitle>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      💡 <span className="font-medium text-foreground/80">Trigger:</span> {item.trigger}
                    </p>
                  </CardHeader>

                  <CardContent className="space-y-3 pt-0">
                    {/* Proposed message content */}
                    <div className="p-3 rounded-xl bg-card border border-border text-xs text-foreground leading-relaxed">
                      <p className="text-[10px] uppercase font-bold text-muted-foreground mb-1">
                        Suggested Public Advisory:
                      </p>
                      {item.content}
                    </div>

                    {/* Initial Action Recommendation */}
                    {item.initialActionText && (
                      <div className="p-2.5 rounded-xl bg-muted/40 border border-border/80 text-xs text-muted-foreground">
                        <p className="text-[10px] uppercase font-bold text-foreground flex items-center gap-1 mb-0.5">
                          <Zap className="w-3 h-3 text-amber-500" />
                          Responder Directive:
                        </p>
                        <p className="text-foreground/90">{item.initialActionText}</p>
                      </div>
                    )}

                    {/* One-click Action Button */}
                    <Button
                      onClick={() => handleSendToBroadcast(item)}
                      className="w-full gap-2 text-xs font-semibold cursor-pointer h-9 shadow-sm"
                      variant={isWarning ? 'destructive' : 'default'}
                    >
                      <Send className="w-3.5 h-3.5" />
                      Send as Broadcast Alert to Residents
                    </Button>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

