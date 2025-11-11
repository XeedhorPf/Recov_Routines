export function calculateIMC(weightKg: number, heightCm: number): number {
  const heightM = heightCm / 100;
  return Math.round((weightKg / (heightM * heightM)) * 10) / 10;
}

export function calculateTMB(
  weightKg: number,
  heightCm: number,
  age: number,
  sex: 'male' | 'female'
): number {
  if (sex === 'male') {
    return Math.round(88.362 + 13.397 * weightKg + 4.799 * heightCm - 5.677 * age);
  } else {
    return Math.round(447.593 + 9.247 * weightKg + 3.098 * heightCm - 4.330 * age);
  }
}

export function getIMCCategory(imc: number): string {
  if (imc < 18.5) return 'Bajo peso';
  if (imc < 25) return 'Peso normal';
  if (imc < 30) return 'Sobrepeso';
  return 'Obesidad';
}

export function calculateDailyCalories(tmb: number, activityLevel: number = 1.375): number {
  return Math.round(tmb * activityLevel);
}
