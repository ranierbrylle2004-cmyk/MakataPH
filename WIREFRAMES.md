# MakataPH Wireframes

## 1. Login Page

```
┌─────────────────────────────────────────────────────────┐
│                                                         │
│              [Book Icon] MakataPH                       │
│         Your Board Exam Preparation Partner            │
│                                                         │
│   ┌───────────────────────────────────────────┐        │
│   │                                           │        │
│   │        Welcome Back                       │        │
│   │                                           │        │
│   │   Email Address                           │        │
│   │   [_____________________________]         │        │
│   │                                           │        │
│   │   Password                                │        │
│   │   [_____________________________]         │        │
│   │                                           │        │
│   │   [✓] Remember me    Forgot password?    │        │
│   │                                           │        │
│   │   [    Sign In  →    ]                   │        │
│   │                                           │        │
│   │   Don't have an account? Sign up now     │        │
│   │                                           │        │
│   └───────────────────────────────────────────┘        │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

---

## 2. Signup Page

```
┌─────────────────────────────────────────────────────────┐
│                                                         │
│              [Book Icon] MakataPH                       │
│           Start Your Board Exam Journey                │
│                                                         │
│   ┌───────────────────────────────────────────┐        │
│   │                                           │        │
│   │        Create Account                     │        │
│   │                                           │        │
│   │   Full Name                               │        │
│   │   [_____________________________]         │        │
│   │                                           │        │
│   │   Email Address                           │        │
│   │   [_____________________________]         │        │
│   │                                           │        │
│   │   Board Exam Type                         │        │
│   │   [▼ Select your exam            ]        │        │
│   │                                           │        │
│   │   Password                                │        │
│   │   [_____________________________]         │        │
│   │                                           │        │
│   │   Confirm Password                        │        │
│   │   [_____________________________]         │        │
│   │                                           │        │
│   │   [  Create Account  →  ]                │        │
│   │                                           │        │
│   │   Already have an account? Sign in       │        │
│   │                                           │        │
│   └───────────────────────────────────────────┘        │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

---

## 3. Dashboard - Main View (Desktop)

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ SIDEBAR                    │ MAIN CONTENT AREA                              │
│ (Width: 256px)             │                                                │
├────────────────────────────┼────────────────────────────────────────────────┤
│                            │                                                │
│ [Book] MakataPH            │  Welcome back, Juan!                          │
│                            │  Track your progress and continue your exam... │
│ ┌──────────────────────┐   │                                                │
│ │ [JD] Juan Dela Cruz  │   │  ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐         │
│ │ Civil Engineering    │   │  │ 68%  │ │  42  │ │ 82%  │ │  24  │         │
│ └──────────────────────┘   │  │Overall│ │Quizzes│ │Avg   │ │Study │         │
│                            │  │Progress│ │Done  │ │Score │ │Hours │         │
│ [●] Dashboard              │  └──────┘ └──────┘ └──────┘ └──────┘         │
│ [ ] Practice               │                                                │
│ [ ] Mock Exams             │  Subject Progress     Recent Activity          │
│ [ ] Formulas               │  ┌─────────────────┐  ┌──────────────────────┐│
│ [ ] Community              │  │ Mathematics 75% │  │ Math Quiz #12  85%   ││
│ [ ] Add Subject            │  │ ████████▒▒▒▒▒▒  │  │ Mock Exam A    72%   ││
│                            │  │                 │  │ Practice Alg   90%   ││
│                            │  │ English 60%     │  └──────────────────────┘│
│ ┌──────────────────────┐   │  │ ██████▒▒▒▒▒▒▒▒  │                          │
│ │ [↓] Logout           │   │  │                 │  Recommended for You      │
│ └──────────────────────┘   │  │ Professional 45%│  ┌────────────────────┐  │
│                            │  │ ████▒▒▒▒▒▒▒▒▒▒▒  │  │ NEEDS ATTENTION    │  │
│                            │  │                 │  │ Professional Subj  │  │
│                            │  │ Gen Engineering │  ├────────────────────┤  │
│                            │  │ ████████████▒▒  │  │ CONTINUE LEARNING  │  │
│                            │  └─────────────────┘  │ Math Quiz #13      │  │
│                            │                       └────────────────────┘  │
│                            │                                                │
└────────────────────────────┴────────────────────────────────────────────────┘
                                                        [💬] ← Chatbot Button
```

---

## 4. Dashboard - Practice Tab

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ SIDEBAR                    │ MAIN CONTENT AREA                              │
├────────────────────────────┼────────────────────────────────────────────────┤
│                            │                                                │
│ [Book] MakataPH            │  Practice Quizzes                             │
│                            │                                                │
│ [●] Dashboard              │  ┌─────────────┐ ┌─────────────┐ ┌──────────┐ │
│ [●] Practice               │  │ [📘]        │ │ [📘]        │ │ [📘]     │ │
│ [ ] Mock Exams             │  │ Mathematics │ │ English     │ │ Prof...  │ │
│ [ ] Formulas               │  │ 75% done    │ │ 60% done    │ │ 45% done │ │
│ [ ] Community              │  │             │ │             │ │          │ │
│ [ ] Add Subject            │  │ [Start      │ │ [Start      │ │ [Start   │ │
│                            │  │  Practice]  │ │  Practice]  │ │  Practice││ │
│ [↓] Logout                 │  └─────────────┘ └─────────────┘ └──────────┘ │
│                            │                                                │
│                            │  ┌─────────────┐                               │
│                            │  │ [📘]        │                               │
│                            │  │ Gen Eng     │                               │
│                            │  │ 80% done    │                               │
│                            │  │             │                               │
│                            │  │ [Start      │                               │
│                            │  │  Practice]  │                               │
│                            │  └─────────────┘                               │
│                            │                                                │
└────────────────────────────┴────────────────────────────────────────────────┘
```

---

## 5. Dashboard - Mock Exams Tab

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ SIDEBAR                    │ MAIN CONTENT AREA                              │
├────────────────────────────┼────────────────────────────────────────────────┤
│                            │                                                │
│ [Book] MakataPH            │  Mock Exams                                   │
│                            │                                                │
│ [●] Dashboard              │  ┌────────────────────────────────────────────┐│
│ [ ] Practice               │  │ Set A - Full Exam                          ││
│ [●] Mock Exams             │  │ 180 minutes • 200 questions  [Start Exam]  ││
│ [ ] Formulas               │  └────────────────────────────────────────────┘│
│ [ ] Community              │                                                │
│ [ ] Add Subject            │  ┌────────────────────────────────────────────┐│
│                            │  │ Set B - Full Exam                          ││
│ [↓] Logout                 │  │ 180 minutes • 200 questions  [Start Exam]  ││
│                            │  └────────────────────────────────────────────┘│
│                            │                                                │
│                            │  ┌────────────────────────────────────────────┐│
│                            │  │ Set C - Full Exam                          ││
│                            │  │ 180 minutes • 200 questions  [Start Exam]  ││
│                            │  └────────────────────────────────────────────┘│
│                            │                                                │
└────────────────────────────┴────────────────────────────────────────────────┘
```

---

## 6. Dashboard - Add Subject Tab

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ SIDEBAR                    │ MAIN CONTENT AREA                              │
├────────────────────────────┼────────────────────────────────────────────────┤
│                            │                                                │
│ [Book] MakataPH            │  Add Subject                                  │
│                            │                                                │
│ [●] Dashboard              │  Create New Subject                           │
│ [ ] Practice               │  ┌────────────────────────────────────────────┐│
│ [ ] Mock Exams             │  │ Subject Name        Color                  ││
│ [ ] Formulas               │  │ [____________]      [▼ Orange  ]           ││
│ [ ] Community              │  │                                            ││
│ [●] Add Subject            │  │ Upload Study Materials (Optional)          ││
│                            │  │ ┌──────────────────────────────────────┐  ││
│ [↓] Logout                 │  │ │ [📤] Upload PDF Document             │  ││
│                            │  │ │ AI will scan and generate practice,  │  ││
│                            │  │ │ mock exams, and formulas             │  ││
│                            │  │ └──────────────────────────────────────┘  ││
│                            │  │                                            ││
│                            │  │ AI will generate:                          ││
│                            │  │ [✓] Practice Quizzes                       ││
│                            │  │ [✓] Mock Exams                             ││
│                            │  │ [✓] Formulas                               ││
│                            │  │                                            ││
│                            │  │                      [+ Add Subject]       ││
│                            │  └────────────────────────────────────────────┘│
│                            │                                                │
│                            │  Manage Subjects                              │
│                            │  ┌────────────────────────────────────────────┐│
│                            │  │ ● Mathematics    75% progress   [✏️] [🗑️]  ││
│                            │  │ ● English        60% progress   [✏️] [🗑️]  ││
│                            │  │ ● Professional   45% progress   [✏️] [🗑️]  ││
│                            │  │ ● Gen Eng        80% progress   [✏️] [🗑️]  ││
│                            │  └────────────────────────────────────────────┘│
└────────────────────────────┴────────────────────────────────────────────────┘
```

---

## 7. Mobile View - Dashboard

```
┌────────────────────────────┐
│ [☰] 📚 MakataPH            │ ← Header (Sticky)
├────────────────────────────┤
│                            │
│  Welcome back, Juan!       │
│  Track your progress...    │
│                            │
│  ┌──────┐  ┌──────┐        │
│  │ 68%  │  │  42  │        │
│  │Overall│  │Quizzes│        │
│  └──────┘  └──────┘        │
│                            │
│  ┌──────┐  ┌──────┐        │
│  │ 82%  │  │  24  │        │
│  │ Avg  │  │Hours │        │
│  └──────┘  └──────┘        │
│                            │
│  Subject Progress          │
│  ┌──────────────────────┐  │
│  │ Mathematics 75%      │  │
│  │ ████████▒▒▒▒▒▒       │  │
│  │ English 60%          │  │
│  │ ██████▒▒▒▒▒▒▒▒       │  │
│  └──────────────────────┘  │
│                            │
│  Recent Activity           │
│  ┌──────────────────────┐  │
│  │ Math Quiz #12   85%  │  │
│  │ Mock Exam A     72%  │  │
│  └──────────────────────┘  │
│                            │
│                      [💬]  │ ← Chatbot
└────────────────────────────┘
```

---

## 8. Mobile View - Sidebar (Open)

```
┌────────────────────────────┐
│ [Overlay - Dark 50%]       │
│                            │
│ ┌──────────────────────┐   │
│ │ 📚 MakataPH          │   │
│ │                      │   │
│ │ ┌────────────────┐   │   │
│ │ │ [JD] Juan DC   │   │   │
│ │ │ Civil Eng      │   │   │
│ │ └────────────────┘   │   │
│ │                      │   │
│ │ [●] Dashboard        │   │
│ │ [ ] Practice         │   │
│ │ [ ] Mock Exams       │   │
│ │ [ ] Formulas         │   │
│ │ [ ] Community        │   │
│ │ [ ] Add Subject      │   │
│ │                      │   │
│ │ ┌────────────────┐   │   │
│ │ │ [↓] Logout     │   │   │
│ │ └────────────────┘   │   │
│ └──────────────────────┘   │
│                            │
└────────────────────────────┘
```

---

## 9. AI Chatbot - Desktop

```
                              ┌─────────────────────────────┐
                              │ [💬] AI Study Assistant     │
                              │     Always here to help  [─]│
                              ├─────────────────────────────┤
                              │                             │
                              │  ┌─────────────────────┐    │
                              │  │ Hi! I'm your AI     │    │
                              │  │ study assistant...  │    │
                              │  └─────────────────────┘    │
                              │                             │
                              │          ┌──────────────┐   │
                              │          │ Can you help │   │
                              │          │ me with math?│   │
                              │          └──────────────┘   │
                              │                             │
                              │  ┌─────────────────────┐    │
                              │  │ Of course! I can    │    │
                              │  │ help you with...    │    │
                              │  └─────────────────────┘    │
                              │                             │
                              ├─────────────────────────────┤
                              │ [Ask me anything...   ] [→]│
                              └─────────────────────────────┘
```

---

## 10. AI Chatbot - Mobile (Full Screen)

```
┌────────────────────────────┐
│ [💬] AI Study Assistant    │
│     Always here to help [─]│
├────────────────────────────┤
│                            │
│  ┌──────────────────────┐  │
│  │ Hi! I'm your AI      │  │
│  │ study assistant...   │  │
│  └──────────────────────┘  │
│                            │
│          ┌────────────┐    │
│          │ Can you    │    │
│          │ help me?   │    │
│          └────────────┘    │
│                            │
│  ┌──────────────────────┐  │
│  │ Of course! I can     │  │
│  │ help you with...     │  │
│  └──────────────────────┘  │
│                            │
│                            │
│                            │
│                            │
│                            │
│                            │
├────────────────────────────┤
│ [Ask me anything...  ] [→]│
└────────────────────────────┘
```

---

## Color Scheme

- **Primary**: Orange (#ea580c, #f97316, #fb923c)
- **Background Dark**: #0a0e1a
- **Card Background**: #111827
- **Border**: #1f2937
- **Text**: White, Orange tints
- **Accent Colors**: Green, Purple, Amber, Teal, Cyan

## Key Features

1. **Responsive Design**: Mobile-first with hamburger menu
2. **Dark Theme**: Consistent dark backgrounds across all pages
3. **Orange Accents**: Primary actions and highlights
4. **Subject Management**: Add, edit, delete subjects with color coding
5. **PDF Upload**: AI-powered content generation
6. **Progress Tracking**: Visual progress bars and statistics
7. **AI Chatbot**: Floating assistant for help
8. **Multi-tab Navigation**: Dashboard, Practice, Mock Exams, Formulas, Community, Add Subject

## Navigation Flow

```
Login → Dashboard
  ↓
Signup → Dashboard
  
Dashboard Tabs:
  - Dashboard (Overview & Stats)
  - Practice (Subject-based quizzes)
  - Mock Exams (Full practice tests)
  - Formulas (Reference materials)
  - Community (Connect with others)
  - Add Subject (Manage subjects + PDF upload)
```
