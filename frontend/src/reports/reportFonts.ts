import { Font } from '@react-pdf/renderer';
import regular from '../assets/fonts/NotoSans-Regular.ttf?inline';
import medium from '../assets/fonts/NotoSans-Medium.ttf?inline';
import semibold from '../assets/fonts/NotoSans-SemiBold.ttf?inline';
import bold from '../assets/fonts/NotoSans-Bold.ttf?inline';
import mono from '../assets/fonts/NotoSansMono-Regular.ttf?inline';

// Bundled data URLs work offline in browser and Node, with no font-hosting service.
Font.register({
  family: 'ReportSans',
  fonts: [
    { src: regular, fontWeight: 400 },
    { src: medium, fontWeight: 500 },
    { src: semibold, fontWeight: 600 },
    { src: bold, fontWeight: 700 },
  ],
});
Font.register({ family: 'ReportMono', src: mono });
Font.registerHyphenationCallback((word) => [word]);
