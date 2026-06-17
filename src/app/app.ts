import { Component } from '@angular/core';
import { PergaminoComponent } from './pages/pergamino/pergamino';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [PergaminoComponent],
  template: `<app-pergamino />`,
})
export class AppComponent {}