import house from './house.js'; import forest from './forest.js'; import park from './park.js'; import school from './school.js'; import cave from './cave.js';
import c1 from '../covers/house.jpg'; import c2 from '../covers/forest.jpg'; import c3 from '../covers/park.jpg'; import c4 from '../covers/school.jpg'; import c5 from '../covers/cave.jpg';
export const chapters = [{ ...house, cover: c1 }, { ...forest, cover: c2 }, { ...park, cover: c3 }, { ...school, cover: c4 }, { ...cave, cover: c5 }];
