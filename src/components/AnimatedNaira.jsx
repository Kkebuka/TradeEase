import { formatNaira } from '../utils/helpers';
import { useCountUp } from '../utils/motion';

// Naira amount that counts up to its value (and glides when the value changes).
export default function AnimatedNaira({ value, duration = 700 }) {
  const shown = useCountUp(value, duration);
  return formatNaira(shown);
}
