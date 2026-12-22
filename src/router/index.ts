import { createRouter, createWebHashHistory } from 'vue-router';
import DashboardView from '@/views/DashboardView.vue';
import LiveMapView from '@/views/LiveMapView.vue';
import CommandConsoleView from '@/views/CommandConsoleView.vue';
import ProtocolLabView from '@/views/ProtocolLabView.vue';

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    {
      path: '/',
      name: 'dashboard',
      component: DashboardView,
      meta: { title: 'Fleet Overview' },
    },
    {
      path: '/map',
      name: 'map',
      component: LiveMapView,
      meta: { title: 'Live Map & Geofences' },
    },
    {
      path: '/commands',
      name: 'commands',
      component: CommandConsoleView,
      meta: { title: '4G Command Console' },
    },
    {
      path: '/protocol-lab',
      name: 'protocol-lab',
      component: ProtocolLabView,
      meta: { title: 'CAN Decoder & OTA Lab' },
    },
  ],
});

router.afterEach((to) => {
  const title = to.meta?.title ? `${to.meta.title} — VoltFleet Cloud` : 'VoltFleet Cloud';
  document.title = title;
});

export default router;
