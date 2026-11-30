import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import { useApp } from './lib/store'
import { Spinner, Toast } from './components/ui'
import { Start, Intro, Auth, SetupName, SetupArea, SetupHouse } from './screens/onboarding/Onboarding'
import Home from './screens/home/Home'
import Promises from './screens/home/Promises'
import PromiseDetail from './screens/home/PromiseDetail'
import Ledger from './screens/home/Ledger'
import Notifications from './screens/home/Notifications'
import SheetHost from './screens/home/SheetHost'
import FindHome from './screens/find/FindHome'
import { GroupBuyList, GroupBuyDetail } from './screens/find/GroupBuy'
import { Community, PostDetail, PostWrite } from './screens/find/Community'
import FindSearch from './screens/find/FindSearch'
import { MyHome, MyProfile, NotifySettings, Privacy, Help } from './screens/my/My'

const ONBOARD: Record<string, string[]> = {
  signedOut: ['/start', '/intro/1', '/intro/2', '/auth'],
  profile: ['/setup/name', '/setup/area'],
  house: ['/setup/house', '/setup/name', '/setup/area'],
}

export default function App() {
  const { phase } = useApp()
  const loc = useLocation()

  useEffect(() => { window.scrollTo(0, 0) }, [loc.pathname])

  if (phase === 'loading') return <div className="app"><Spinner /></div>

  if (phase !== 'ready') {
    const allowed = ONBOARD[phase]
    if (!allowed.includes(loc.pathname)) return <Navigate to={allowed[0]} replace />
    return (
      <div className="app">
        <Routes>
          <Route path="/start" element={<Start />} />
          <Route path="/intro/:n" element={<Intro />} />
          <Route path="/auth" element={<Auth />} />
          <Route path="/setup/name" element={<SetupName />} />
          <Route path="/setup/area" element={<SetupArea />} />
          <Route path="/setup/house" element={<SetupHouse />} />
        </Routes>
        <Toast />
      </div>
    )
  }

  return (
    <div className="app">
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/promises" element={<Promises />} />
        <Route path="/promises/:id" element={<PromiseDetail />} />
        <Route path="/ledger" element={<Ledger />} />
        <Route path="/notifications" element={<Notifications />} />
        <Route path="/find" element={<FindHome />} />
        <Route path="/find/search" element={<FindSearch />} />
        <Route path="/find/groupbuy" element={<GroupBuyList />} />
        <Route path="/find/groupbuy/:id" element={<GroupBuyDetail />} />
        <Route path="/find/community" element={<Community />} />
        <Route path="/find/community/write" element={<PostWrite />} />
        <Route path="/find/community/:id" element={<PostDetail />} />
        <Route path="/my" element={<MyHome />} />
        <Route path="/my/profile" element={<MyProfile />} />
        <Route path="/my/notify" element={<NotifySettings />} />
        <Route path="/my/privacy" element={<Privacy />} />
        <Route path="/my/help" element={<Help />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <SheetHost />
      <Toast />
    </div>
  )
}
