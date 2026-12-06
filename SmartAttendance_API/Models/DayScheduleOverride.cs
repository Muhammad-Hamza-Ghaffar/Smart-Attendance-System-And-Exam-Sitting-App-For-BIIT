using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace SmartAttendance_API.Models
{
    [Table("DayScheduleOverride")]
    public class DayScheduleOverride
    {
        [Key]
        [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
        public int override_id { get; set; }

        [Column(TypeName = "date")]
        public DateTime target_date { get; set; }

        [Required]
        [StringLength(50)]
        public string action_type { get; set; } // Holiday | DayOverride

        [StringLength(20)]
        public string follow_day { get; set; } // Monday, Tuesday, etc. (for DayOverride)

        [StringLength(250)]
        public string reason { get; set; }

        public DateTime created_at { get; set; }
    }
}

