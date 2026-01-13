<script lang="ts">
  import { route } from './router'
  import Nav from './Nav.svelte'
  import PageWrapper from './PageWrapper.svelte'
  import Therapists from './pages/Therapists.svelte'
  import Patients from './pages/Patients.svelte'
  import Groups from './pages/Groups.svelte'
  import GroupsList from './pages/GroupsList.svelte'
  import GroupAttendance from './pages/GroupAttendance.svelte'
  import Waitlist from './pages/Waitlist.svelte'
  import MonthlyReport from './pages/MonthlyReport.svelte'
  import Registration from './pages/Registration.svelte'
  import History from './pages/History.svelte'
  import PatientsInGroup from './pages/PatientsInGroup.svelte'
  import GroupsForPatient from './pages/GroupsForPatient.svelte'
  import PatientAttendance from './pages/PatientAttendance.svelte'
import Indicators from './pages/Indicators.svelte'
  import Settings from './pages/Settings.svelte'
  import { cloudSync } from './lib/cloudSync'
  import { load } from './lib/db'
  import { onMount } from 'svelte'

  const routes: Record<string, any> = {
    therapists: Therapists,
    patients: Patients,
    groups: Groups,
    groupsList: GroupsList,
    groupAttendance: GroupAttendance,
    waitlist: Waitlist,
    monthlyReport: MonthlyReport,
    registration: Registration,
    history: History,
    patientsInGroup: PatientsInGroup,
    groupsForPatient: GroupsForPatient,
    patientAttendance: PatientAttendance,
    indicators: Indicators,
    settings: Settings
  }

  $: current = $route
  $: Comp = routes[current.name] ?? GroupsList

  onMount(async () => {
    // Initialize CloudSync with worker URL (configure via environment variable or settings)
    const workerUrl = import.meta.env.VITE_WORKER_URL || localStorage.getItem('workerUrl') || ''
    const clientId = localStorage.getItem('clientId') || 'client-' + Math.random().toString(36).substr(2, 9)
    
    if (!localStorage.getItem('clientId')) {
      localStorage.setItem('clientId', clientId)
    }
    
    if (workerUrl) {
      // Use relative URL when deployed to Cloudflare (no CORS issues)
      const syncUrl = workerUrl === 'local' ? '' : workerUrl
      cloudSync.init(syncUrl, clientId)
      
      // Always pull latest cloud data on startup
      console.log('[App] Pulling cloud data on startup...')
      try {
        const cloudData = await cloudSync.pullData()
        if (cloudData && typeof cloudData === 'object' && 'statuses' in cloudData) {
          const localData = load()
          const cloudStr = JSON.stringify(cloudData)
          const localStr = JSON.stringify(localData)
          
          if (cloudStr !== localStr) {
            console.log('[App] Cloud data differs from local, updating...')
            const { save } = await import('./lib/db')
            save(cloudData as any)
            // Reload after a small delay to let localStorage update
            setTimeout(() => location.reload(), 50)
            return
          }
          console.log('[App] Cloud and local data match, no reload needed')
        }
      } catch (e) {
        console.warn('[App] Cloud pull failed:', e)
      }
      
      cloudSync.startAutoSync(30000, () => load()) // Sync every 30 seconds
      console.log('[App] CloudSync initialized')
    }
  })
</script>

<Nav />
<div class="pt-[120px] min-h-screen w-full">
  <PageWrapper>
    <svelte:component this={Comp} />
  </PageWrapper>
</div>

