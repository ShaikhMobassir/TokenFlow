# Product Requirements Document (PRD): Tokenflow

## 1. Introduction
**Tokenflow** is a mobile-first digital queue management web application tailored explicitly for college environments (e.g., admin offices, laboratories, faculty consultations). Tokenflow eliminates physical congestion by enabling students to request and track a virtual token while utilizing travel time effectively. 

## 2. Core Objectives
- Minimize physical waiting times across college departments.
- Enhance accessibility and UX specifically tailored for students in active, outdoor scenarios (bright sunlight, moving between classes).
- Provide structural transparency to staff to regulate walk-ins efficiently.

## 2.5 Core Features
- **Interactive Campus Heatmap**: A visual, top-down representation of the college layout (using an SVG component). The map visually indicates the real-time "busyness" of different buildings/departments using color coding (e.g., Green = fast, Yellow = moderate, Red = heavily delayed) based on the current number of waiting tokens.

## 3. Product Features

### 3.1 Student User Stories
- **Map Interaction:** Students logging in are greeted by the interactive campus map. They can tap on a "glowing" or colored building/zone on the map, which opens a bottom sheet or modal showing the specific department queues inside that building, allowing them to join instantly.
- **Department Browsing:** As a student, I want to see a directory of active college departments including estimated wait times and physical locations.
- **Virtual Joining:** As a student, I want to secure a spot in a specific department queue and receive a token number.
- **Smart Tracking:** As a student, I need real-time data on how many people are ahead of me and the estimated time until service, so I know when to leave my current location.
- **Smart Arrival Alerts:** As a student, I need visible alerts when it is time to start traveling towards the department.
- **Snooze Mechanism:** As a student, if I am temporarily tied up, I want to push my token back by 3 spots.
- **Cancel Mechanism:** As a student, I want to abort my queue position if my plans change.
- **Profile Configuration:** As a student, I can upload a photo for staff to easily recognize me.

### 3.2 Staff User Stories
- **Queue Initialization:** As a staff member, I can mark my department as "active" or "paused" (e.g., lunch breaks).
- **Dashboard Overview:** As a staff member, I want to see the sequence of pending tokens in my department.
- **Token Progression:** As a staff member, I can press "Call Next Token" to signal the next student. I can then mark them as "Completed" or "No-Show."
- **Historical Data:** As a staff member, I want an end-of-day summary of the students serviced.

## 4. Technical Setup & Non-Functional Requirements
- **Visual Mapping:** Implement the campus layout as a custom, responsive React SVG component. Do not use heavy external mapping libraries (like Leaflet or Google Maps). Use simple, tappable SVG `<path>` or `<rect>` elements representing buildings.
- **Dynamic Styling:** Bind the fill color of the SVG elements to the real-time queue data from Supabase. Use Tailwind CSS color variables (e.g., `fill-green-500`, `fill-red-500`) to change building states dynamically as the queue grows or shrinks.
- **Performance:** Instant UI reactivity. Realtime wait metric adjustments. High-contrast monochromatic UI elements for legibility.
- **Hosting & Infrastructure:** Managed via Next.js RSC and Supabase Backend. Securely segregated through RLS. 
- **Device Support:** Fully operational on budget Android devices (e.g., Realme Narzo 70) and standardized staff desktop monitors.

## 4.5 Database Requirements -> Important Notes
- **Map Data Aggregation:** To power the heatmap efficiently without fetching every single token, write a Supabase database function or view that aggregates the COUNT of waiting tokens per department_id. The Next.js frontend should subscribe to this aggregated data to color-code the SVG map.
- **UI/UX for Map:** Keep the SVG map extremely minimalist—wireframe style. Ensure the tappable hitboxes for buildings are large enough for thumbs on mobile screens.

## 5. Success Metrics
- Average Wait Time physically in the department drops by >70%.
- Ratio of "No Shows" relative to Total Virtual Tokens requested remains <15%.
