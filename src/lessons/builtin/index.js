// 코드에 들어 있는 기본 샘플 수업 목록 (Firestore 없이도 바로 사용 가능)
import { MIDDLE_CLIMATE_ID, MIDDLE_CLIMATE_LESSON } from './middleClimate.js'

export const BUILTIN_LESSONS = { [MIDDLE_CLIMATE_ID]: MIDDLE_CLIMATE_LESSON }
export const DEFAULT_LESSON_ID = MIDDLE_CLIMATE_ID
export const isBuiltinId = (id) => typeof id === 'string' && id.startsWith('builtin:')
