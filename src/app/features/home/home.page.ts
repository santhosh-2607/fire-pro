import { Component, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

interface Offering {
  icon: string;
  title: string;
  copy: string;
  price: string;
}

interface Step {
  num: string;
  title: string;
  copy: string;
}

interface Tip {
  icon: string;
  title: string;
  copy: string;
}

interface Faq {
  q: string;
  a: string;
}

@Component({
  selector: 'app-home',
  imports: [RouterLink],
  templateUrl: './home.page.html',
  styleUrl: './home.page.scss',
})
export class HomePage {
  protected readonly heroImage = 'images/hero_technician.png';
  protected readonly burnerImage = 'images/service_burner.png';
  protected readonly teamImage = 'images/service_team.png';

  protected readonly offerings: Offering[] = [
    {
      icon: '💨',
      title: 'Gas Leak Safety Check',
      copy: 'Pressure-tested inspection of the cylinder, regulator, tubing and burner inlets with an instant leak-down report.',
      price: 'From ₹500',
    },
    {
      icon: '🔧',
      title: 'Burner Repair & Servicing',
      copy: 'Cleaning, jet unclogging and air-shutter tuning so every burner lights first time with a steady blue flame.',
      price: 'From ₹600',
    },
    {
      icon: '⚡',
      title: 'Auto-Ignition Repair',
      copy: 'Diagnosis and replacement of spark modules, wiring and push-button assemblies on modern hobs.',
      price: 'From ₹950',
    },
    {
      icon: '🧽',
      title: 'Deep Cleaning & AMC',
      copy: 'Full strip-down degrease of burners, grates and drip trays, plus an annual maintenance plan if you want one.',
      price: 'From ₹900',
    },
    {
      icon: '🛠️',
      title: 'New Installation & Fitting',
      copy: 'Countertop cut-outs, hob sealing, pipeline connection and a signed leak test on completion.',
      price: 'From ₹1,500',
    },
    {
      icon: '🔩',
      title: 'Tube & Regulator Replacement',
      copy: 'ISI-marked hose, clamp and regulator swap with the manufacturing date stamped on your job card.',
      price: 'From ₹450',
    },
    {
      icon: '🍳',
      title: 'Commercial Range Service',
      copy: 'Multi-burner restaurant and canteen ranges serviced out of hours so your kitchen never loses a shift.',
      price: 'From ₹3,200',
    },
    {
      icon: '🧾',
      title: 'Warranty & Spare Fitting',
      copy: 'Genuine spares for Prestige, Faber, Bosch, Sunflame, Elica and Butterfly with a 90-day workmanship warranty.',
      price: 'Parts at MRP',
    },
    {
      icon: '🛡️',
      title: 'Annual Safety Audit',
      copy: 'A 21-point safety audit for homes and kitchens, with a compliance certificate you can share with your society.',
      price: 'From ₹1,100',
    },
  ];

  protected readonly steps: Step[] = [
    {
      num: '1',
      title: 'Tell us the problem',
      copy: 'Book online in under two minutes — stove type, the issue and when you would like us to visit.',
    },
    {
      num: '2',
      title: 'Get a confirmed slot',
      copy: 'Our team assigns the right technician for your area and calls you back with an arrival window.',
    },
    {
      num: '3',
      title: 'Technician fixes it',
      copy: 'A background-checked technician arrives with spares, does the repair and shows you the leak-test result.',
    },
    {
      num: '4',
      title: 'Approved price, warranty',
      copy: 'You approve the final amount on the job card. Workmanship is covered for 90 days.',
    },
  ];

  protected readonly tips: Tip[] = [
    {
      icon: '🔥',
      title: 'How to check for a leak safely',
      copy: 'Brush soapy water on the regulator and hose joints. Growing bubbles mean a leak — shut the valve and call us.',
    },
    {
      icon: '💧',
      title: 'Keep burner jets clean',
      copy: 'A blocked jet is the most common cause of a yellow flame. Soak the burner cap in warm soapy water monthly.',
    },
    {
      icon: '📅',
      title: 'Replace the hose every 2 years',
      copy: 'Rubber hoses harden and crack. Check the printed date on the tube — if it is over two years old, replace it.',
    },
  ];

  protected readonly faqs: Faq[] = [
    {
      q: 'Which areas do you cover?',
      a: 'We currently serve Bengaluru and its suburbs, including Indiranagar, Koramangala, Whitefield, Jayanagar, HSR Layout, Hebbal and Yelahanka. Enter your area while booking and the app assigns a technician who covers it.',
    },
    {
      q: 'How quickly can a technician reach me?',
      a: 'Urgent tickets (gas leaks, uncontrolled flow) are dispatched the same day, usually within 2–3 hours. Standard repairs are booked for the next available slot you pick on the form.',
    },
    {
      q: 'Do you bring spare parts?',
      a: 'Yes. Each technician carries the common jets, igniter modules, knobs and regulators. If a specific part is needed we order it and confirm the price with you before fitting.',
    },
    {
      q: 'Is the work guaranteed?',
      a: 'Every job includes a 90-day workmanship warranty. If the same fault returns within that window we will re-attend at no extra charge.',
    },
    {
      q: 'How do I know the price in advance?',
      a: 'The booking form shows an indicative quote the moment you choose an issue and stove type. The final amount is only confirmed with you on site.',
    },
  ];

  protected readonly openFaq = signal<number | null>(0);

  protected readonly activeFaq = computed(() => this.openFaq());

  protected toggleFaq(index: number): void {
    this.openFaq.update((current) => (current === index ? null : index));
  }
}
