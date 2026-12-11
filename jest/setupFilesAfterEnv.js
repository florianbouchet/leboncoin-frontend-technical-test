import "@testing-library/jest-dom";
import { toHaveNoViolations } from "jest-axe";

// Règles d'accessibilité axe-core : expect(await axe(container)).toHaveNoViolations()
expect.extend(toHaveNoViolations);
