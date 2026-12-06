using SmartAttendance_API.Models;
using System;
using System.Linq;
using System.Web.Http;
using System.Web.Http.Cors;

namespace SmartAttendance_API.Controllers
{
    [EnableCors(origins: "*", headers: "*", methods: "*")]
    public class CourseController : ApiController
    {
        [HttpGet]
        [Route("api/courses")]
        public IHttpActionResult GetCourses()
        {
            try
            {
                using (var db = new AppDbContext())
                {
                    var list = (from c in db.Courses
                                join s in db.Sections on c.course_id equals s.course_id into secGroup
                                from s in secGroup.DefaultIfEmpty()
                                group s by new { c.course_id, c.course_name } into g
                                orderby g.Key.course_name
                                select new
                                {
                                    course_id = g.Key.course_id,
                                    course_name = g.Key.course_name ?? "",
                                    SectionCount = g.Count(x => x != null)
                                }).ToList();

                    return Ok(list);
                }
            }
            catch (Exception ex)
            {
                return InternalServerError(ex);
            }
        }

        [HttpGet]
        [Route("api/courses/section/{secId}")]
        public IHttpActionResult GetCourseBySection(int secId)
        {
            try
            {
                using (var db = new AppDbContext())
                {
                    var result = (from s in db.Sections
                                  join c in db.Courses on s.course_id equals c.course_id
                                  where s.sec_id == secId
                                  select new
                                  {
                                      course_id = c.course_id,
                                      course_name = c.course_name ?? "",
                                      sec_name = s.sec_name ?? ""
                                  }).FirstOrDefault();

                    if (result != null)
                    {
                        return Ok(result);
                    }

                    return NotFound();
                }
            }
            catch (Exception ex)
            {
                return InternalServerError(ex);
            }
        }
    }
}
