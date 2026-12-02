import { useRoute } from './router';
import { Home } from './screens/Home';
import { ExamPicker, ExamIntro } from './screens/Exam';
import { ChapterList, Learn, Tricks } from './screens/Topics';
import { Quiz } from './screens/Quiz';
import { Result } from './screens/Result';
import { History } from './screens/History';
import { Profile } from './screens/Profile';
import { AuthGate } from './auth/Auth';

export default function App() {
  return (
    <AuthGate>
      <Screens />
    </AuthGate>
  );
}

function Screens() {
  const [page, a] = useRoute();

  switch (page) {
    case 'exam':
    case 'mini':
      return a ? <ExamIntro mode={page} sectionId={a} /> : <ExamPicker mode={page} />;
    case 'topics':
      return a ? <Learn chapterId={a} withTest /> : <ChapterList base="topics" title="Topic Questions" />;
    case 'learn':
      return a ? <Learn chapterId={a} /> : <ChapterList base="learn" title="Easy Explanation of Topics" />;
    case 'quiz':
      return <Quiz />;
    case 'result':
      return <Result attemptId={a} />;
    case 'tricks':
      return <Tricks />;
    case 'history':
      return <History />;
    case 'profile':
      return <Profile />;
    default:
      return <Home />;
  }
}
