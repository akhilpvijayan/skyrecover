import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'flights' },
  {
    path: 'flights',
    loadComponent: () =>
      import('./pages/flights/flights-page.component').then((m) => m.FlightsPageComponent),
  },
  {
    path: 'control-room',
    loadComponent: () =>
      import('./pages/control-room/control-room-page.component').then(
        (m) => m.ControlRoomPageComponent
      ),
  },
  {
    path: 'control-room/:flightId',
    loadComponent: () =>
      import('./pages/control-room/control-room-page.component').then(
        (m) => m.ControlRoomPageComponent
      ),
  },
  {
    path: 'policies',
    loadComponent: () =>
      import('./pages/policies/policies-page.component').then((m) => m.PoliciesPageComponent),
  },
  { path: '**', redirectTo: 'flights' },
];
