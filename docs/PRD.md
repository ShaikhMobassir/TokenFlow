# Product Requirements Document (PRD): Tokenflow

## 1. Introduction
**Tokenflow** is a mobile-first digital queue management web application tailored explicitly for college environments (e.g., admin offices, laboratories, faculty consultations). Tokenflow eliminates physical congestion by enabling students to request and track a virtual token while utilizing travel time effectively. 

## 2. Core Objectives
- Minimize physical waiting times across college departments.
- Enhance accessibility and UX specifically tailored for students in active, outdoor scenarios (bright sunlight, moving between classes).
- Provide structural transparency to staff to regulate walk-ins efficiently.

## 3. Product Features

### 3.1 Student User Stories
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

## 4. Non-Functional Requirements
- **Performance:** Instant UI reactivity. Realtime wait metric adjustments. High-contrast monochromatic UI elements for legibility.
- **Hosting & Infrastructure:** Managed via Next.js RSC and Supabase Backend. Securely segregated through RLS. 
- **Device Support:** Fully operational on budget Android devices (e.g., Realme Narzo 70) and standardized staff desktop monitors.

## 5. Success Metrics
- Average Wait Time physically in the department drops by >70%.
- Ratio of "No Shows" relative to Total Virtual Tokens requested remains <15%.
