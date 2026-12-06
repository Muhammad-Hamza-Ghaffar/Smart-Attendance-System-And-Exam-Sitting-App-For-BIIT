using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace SmartAttendance_API.Models
{
    [Table("RecheckRequest")]
    public class RecheckRequest
    {
        [Key]
        [DatabaseGenerated(DatabaseGeneratedOption.None)]
        public int request_id { get; set; }

        public int? att_id { get; set; }

        [StringLength(50)]
        public string sid { get; set; }

        [StringLength(20)]
        public string status { get; set; }

        public DateTime? request_date { get; set; }

        public bool? is_cleared { get; set; }

        public bool? is_cleared_teacher { get; set; }
    }
}
