import React, { useState, useEffect } from 'react';
import {
  Users,
  Search,
  Coins,
  Eye,
  ArrowUpDown,
} from 'lucide-react';
import { fetchTeacherStudents } from '../api/analytics';
import { StudentPerformanceModal } from '../components/StudentPerformanceModal';

interface StudentsViewProps {
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

export const StudentsView: React.FC<StudentsViewProps> = ({ showToast }) => {
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState<'points' | 'quizzes' | 'name'>('points');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);

  const loadStudents = async () => {
    try {
      setLoading(true);
      const res = await fetchTeacherStudents({
        search: searchTerm,
        sortBy,
        sortOrder,
      });
      setStudents(res.students || []);
    } catch (err: any) {
      showToast(err.message || 'Failed to load students directory', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStudents();
  }, [searchTerm, sortBy, sortOrder]);

  return (
    <div className="space-y-6 pb-12">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-3 border-b border-white/[0.06]">
        <div>
          <h1 className="text-2xl font-black text-white tracking-tight font-['Plus_Jakarta_Sans'] flex items-center gap-2.5">
            <Users className="w-6 h-6 text-blue-400" />
            <span>Students Directory</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Browse all students who participated in your live classroom quizzes.
          </p>
        </div>

        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-500/10 border border-blue-500/20 text-xs font-bold text-blue-300">
          <span>Total Students: {students.length}</span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 p-4 rounded-2xl bg-[#111827] border border-white/[0.07] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search students by name..."
            className="w-full pl-10 pr-4 py-2 rounded-xl bg-[#0B1120] border border-white/[0.08] text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500/70 transition-all"
          />
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500">Sort By:</span>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="px-3 py-1.5 rounded-xl bg-[#0B1120] border border-white/[0.08] text-xs text-white focus:outline-none focus:border-blue-500/70"
          >
            <option value="points">Total Points</option>
            <option value="quizzes">Quizzes Attended</option>
            <option value="name">Student Name</option>
          </select>
          <button
            type="button"
            onClick={() => setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
            className="p-2 rounded-xl bg-[#0B1120] border border-white/[0.08] text-xs text-slate-400 hover:text-white hover:border-blue-500/60 flex items-center gap-1 transition-colors"
            title={`Direction: ${sortOrder}`}
          >
            <ArrowUpDown className="w-3.5 h-3.5" />
            <span className="uppercase text-[10px] font-bold">{sortOrder}</span>
          </button>
        </div>
      </div>

      {/* Students Table */}
      {loading ? (
        <div className="h-64 rounded-2xl bg-[#111827]/60 border border-white/[0.07] animate-pulse" />
      ) : students.length === 0 ? (
        <div className="rounded-2xl p-12 bg-[#111827] border border-white/[0.07] text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 mx-auto shadow-sm">
            <Users className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-white">No Students Found</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            {searchTerm
              ? 'No students match your search criteria.'
              : 'Students will appear here automatically once they join your live quiz sessions!'}
          </p>
        </div>
      ) : (
        <div className="rounded-2xl bg-[#111827] border border-white/[0.07] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0B1120] text-slate-400 uppercase tracking-wider font-semibold border-b border-white/[0.07]">
                <tr>
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Roll No / PRN</th>
                  <th className="py-3 px-4 text-center">Quizzes Attended</th>
                  <th className="py-3 px-4 text-center">Total Points</th>
                  <th className="py-3 px-4 text-center">Coins Earned</th>
                  <th className="py-3 px-4">Last Active</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {students.map((st, idx) => (
                  <tr
                    key={st.studentId || idx}
                    className="hover:bg-white/[0.03] transition-colors cursor-pointer group"
                    onClick={() => setSelectedStudentId(st.studentId)}
                  >
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-blue-600 to-sky-500 flex items-center justify-center text-white font-bold text-xs shadow-sm">
                          {st.name ? st.name.charAt(0).toUpperCase() : 'S'}
                        </div>
                        <div>
                          <div className="font-bold text-white group-hover:text-blue-300 transition-colors">
                            {st.name}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 font-mono text-xs font-semibold text-teal-300">
                      {st.prn || '—'}
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      <span className="px-2.5 py-1 rounded-lg bg-white/[0.05] border border-white/[0.07] font-semibold text-white">
                        {st.quizzesAttended}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      <span className="font-black text-amber-400">{st.totalPoints.toLocaleString()} pts</span>
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      <div className="inline-flex items-center gap-1 text-amber-300 font-bold">
                        <Coins className="w-3.5 h-3.5" />
                        <span>{st.totalCoins || st.totalPoints}</span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-slate-500">
                      {new Date(st.lastActive).toLocaleDateString()}
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedStudentId(st.studentId);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-white/[0.05] hover:bg-blue-600 border border-white/[0.08] text-blue-300 hover:text-white font-semibold flex items-center gap-1.5 ml-auto transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Inspect Profile</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Student Performance Drilldown Modal */}
      {selectedStudentId && (
        <StudentPerformanceModal
          studentId={selectedStudentId}
          onClose={() => setSelectedStudentId(null)}
          showToast={showToast}
        />
      )}
    </div>
  );
};
